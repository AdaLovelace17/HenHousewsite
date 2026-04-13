import os
import json
import threading
import time
import logging
from datetime import datetime, timedelta
from functools import wraps

import eventlet
eventlet.monkey_patch()

import requests as http_requests
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from flask_socketio import SocketIO, emit, join_room
import jwt
import bcrypt
from pymongo import MongoClient, DESCENDING
from bson import ObjectId
from dotenv import load_dotenv

load_dotenv()

logging.basicConfig(level=logging.INFO, format='%(asctime)s %(levelname)s %(message)s')
log = logging.getLogger('henhouse')

app = Flask(__name__)
SECRET_KEY = os.getenv('SECRET_KEY', 'henhouse-super-secret-2026-xxxxx')
app.config['SECRET_KEY'] = SECRET_KEY

CORS(app, origins='*')
socketio = SocketIO(app, cors_allowed_origins='*', async_mode='eventlet')

frontend_build = os.path.join(os.path.dirname(__file__), '..', 'frontend', 'dist')

# ─────────────────────────────────────────────
# MongoDB
# ─────────────────────────────────────────────
MONGO_URI = os.getenv('MONGO_URI', 'mongodb+srv://HenHouse_db_user:Mouna1817@cluster0.cgzyo5y.mongodb.net/')
DB_NAME = 'HenHouse_db'

try:
    mongo = MongoClient(MONGO_URI, serverSelectionTimeoutMS=6000)
    mongo.admin.command('ping')
    db = mongo[DB_NAME]
    users_col      = db['users']
    sensors_col    = db['sensors_log']
    notifs_col     = db['notifications']
    modes_col      = db['mode_settings']
    log.info('MongoDB connected')
    MONGO_OK = True
except Exception as e:
    log.error(f'MongoDB failed: {e}')
    MONGO_OK = False
    db = users_col = sensors_col = notifs_col = modes_col = None

# ─────────────────────────────────────────────
# MQTT (publish-only — bridge on Render handles subscribe)
# ─────────────────────────────────────────────
MQTT_BROKER = os.getenv('MQTT_HOST', 'w150161e.ala.eu-central-1.emqxsl.com')
MQTT_PORT   = int(os.getenv('MQTT_PORT', '8883'))
MQTT_USER   = os.getenv('MQTT_USER', 'HenHouse')
MQTT_PASS   = os.getenv('MQTT_PASS', 'Mouna1817')
TOPIC_COMMANDS  = 'mouna/farm/app_commands'
TOPIC_ACTUATORS = 'mouna/farm/arduino_actuators'

mqtt_client = None
mqtt_ok = False

def init_mqtt():
    global mqtt_client, mqtt_ok
    try:
        import paho.mqtt.client as mqtt
        c = mqtt.Client(mqtt.CallbackAPIVersion.VERSION1, client_id='henhouse_flask')
        c.username_pw_set(MQTT_USER, MQTT_PASS)
        def on_connect(cl, ud, flags, rc):
            global mqtt_ok
            mqtt_ok = (rc == 0)
            log.info(f'MQTT connect rc={rc}')
        def on_disconnect(cl, ud, rc):
            global mqtt_ok
            mqtt_ok = False
        c.on_connect = on_connect
        c.on_disconnect = on_disconnect
        c.tls_set()
        c.connect(MQTT_BROKER, MQTT_PORT, keepalive=60)
        c.loop_start()
        mqtt_client = c
        time.sleep(2)
    except Exception as e:
        log.error(f'MQTT init failed: {e}')

def publish_command(payload: dict, farm_id: str = None):
    if mqtt_client and mqtt_ok:
        try:
            msg = json.dumps(payload)
            # Farm-specific topic if farm_id given
            if farm_id:
                mqtt_client.publish(f'mouna/farm/{farm_id}/commands', msg, qos=1)
                mqtt_client.publish(f'mouna/farm/{farm_id}/actuators', msg, qos=1)
            # Always also publish to global topics (backward compat)
            mqtt_client.publish(TOPIC_COMMANDS,  msg, qos=1)
            mqtt_client.publish(TOPIC_ACTUATORS, msg, qos=1)
            log.info(f'MQTT published: {payload}')
        except Exception as e:
            log.error(f'MQTT publish error: {e}')

# ─────────────────────────────────────────────
# VAPID / Web Push  (Twilio/SMS now handled by bridge.py on Render)
# ─────────────────────────────────────────────
VAPID_PRIVATE = os.getenv('VAPID_PRIVATE', '')
VAPID_PUBLIC  = os.getenv('VAPID_PUBLIC', '')
VAPID_EMAIL   = os.getenv('VAPID_EMAIL', 'admin@henhouse.com')

def send_web_push(subscription_info: dict, title: str, body: str):
    if not VAPID_PRIVATE:
        return
    try:
        from pywebpush import webpush, WebPushException
        webpush(
            subscription_info=subscription_info,
            data=json.dumps({'title': title, 'body': body}),
            vapid_private_key=VAPID_PRIVATE,
            vapid_claims={'sub': f'mailto:{VAPID_EMAIL}'}
        )
    except Exception as e:
        log.error(f'Web push failed: {e}')

# ─────────────────────────────────────────────
# Sensor document normalizer — handles old and new field names
# Old: device_id, created_at, water_dist, trough_dist, co2, windows_open, flow, auger_running
# New: farm_id, timestamp (uptime), tank_pct, trough_pct, gas, window, flow_lpm, motor, food_pct
# ─────────────────────────────────────────────
def _valid_num(val, lo=None, hi=None):
    """Return val if it's a real number in range, else None.
    Arduino sends -1 as 'no reading'; values outside physical bounds are also rejected."""
    if val is None:
        return None
    try:
        v = float(val)
    except (TypeError, ValueError):
        return None
    if v < 0:          # -1 sentinel from Arduino
        return None
    if lo is not None and v < lo:
        return None
    if hi is not None and v > hi:
        return None
    return v

def normalize_doc(doc):
    if not doc:
        return None
    ts = doc.get('timestamp') or doc.get('created_at')
    if isinstance(ts, datetime):
        ts = ts.isoformat()
    return {
        '_id':        str(doc.get('_id', '')),
        'farm_id':    doc.get('farm_id') or doc.get('device_id'),
        'timestamp':  ts,
        'temp':       _valid_num(doc.get('temp'),       lo=-20, hi=70),
        'hum':        _valid_num(doc.get('hum'),        lo=0,   hi=100),
        'out_temp':   _valid_num(doc.get('out_temp'),   lo=-20, hi=70),
        'out_hum':    _valid_num(doc.get('out_hum'),    lo=0,   hi=100),
        'tank_pct':   _valid_num(doc.get('tank_pct'),   lo=0,   hi=100),
        'trough_pct': _valid_num(doc.get('trough_pct'), lo=0,   hi=100),
        'food_pct':   _valid_num(doc.get('food_pct'),   lo=0,   hi=100),
        'flow_lpm':   _valid_num(doc['flow_lpm'] if 'flow_lpm' in doc else doc.get('flow'), lo=0),
        'flame':      bool(doc.get('flame') or doc.get('fire', False)),
        'gas':        _valid_num(doc['gas'] if 'gas' in doc else doc.get('co2'), lo=0),
        'pump':       bool(doc.get('pump', False)),
        'fan':        bool(doc.get('fan', False)),
        'window':     bool(doc.get('window') or doc.get('windows_open', False)),
        'motor':      bool(doc.get('motor') or doc.get('auger_running', False)),
        'uptime':     _valid_num(doc.get('uptime'), lo=0),
        'online':     doc.get('online', True),
    }

def farm_query(farm_id: str) -> dict:
    """Query that matches documents stored with either farm_id or device_id."""
    return {'$or': [{'farm_id': farm_id}, {'device_id': farm_id}]}

# ─────────────────────────────────────────────
# Demo users seed
# ─────────────────────────────────────────────
DEMO_USERS = [
    {
        'email': 'admin@henhouse.com',
        'password': bcrypt.hashpw(b'admin123', bcrypt.gensalt()).decode(),
        'role': 'admin', 'farm_id': None, 'farm_name': None,
        'phone': '', 'whatsapp': '', 'language': 'ar', 'push_subscriptions': [],
    },
    {
        'email': 'client@henhouse.com',
        'password': bcrypt.hashpw(b'client123', bcrypt.gensalt()).decode(),
        'role': 'client', 'farm_id': 'henhouse_1',
        'farm_name': 'مزرعة النموذج',
        'phone': '+213555000111', 'whatsapp': '+213555000111',
        'language': 'ar', 'push_subscriptions': [],
    },
]

def seed_db():
    if not MONGO_OK:
        return
    for u in DEMO_USERS:
        if not users_col.find_one({'email': u['email']}):
            users_col.insert_one(u.copy())
            log.info(f"Seeded user {u['email']}")

    # Indexes for performance
    try:
        sensors_col.create_index([('farm_id', 1), ('_id', DESCENDING)])
        sensors_col.create_index([('device_id', 1), ('created_at', DESCENDING)])
        notifs_col.create_index([('farm_id', 1), ('timestamp', DESCENDING)])
        notifs_col.create_index([('farm_id', 1), ('read', 1)])
        notifs_col.create_index([('farm_id', 1), ('severity', 1)])
        try:
            modes_col.create_index([('farm_id', 1)], unique=True)
        except Exception:
            pass
        users_col.create_index([('email', 1)], unique=True)
        log.info('Indexes created/verified')
    except Exception as e:
        log.error(f'Index creation: {e}')

def cleanup_farm_ids():
    """Fix bad farm_id values written as 'admin' — migrate to 'henhouse_1'."""
    if not MONGO_OK:
        return
    try:
        r1 = modes_col.update_many({'farm_id': 'admin'}, {'$set': {'farm_id': 'henhouse_1'}})
        r2 = notifs_col.update_many({'farm_id': 'admin'}, {'$set': {'farm_id': 'henhouse_1'}})
        if r1.modified_count or r2.modified_count:
            log.info(f'Cleaned farm_id: modes={r1.modified_count}, notifs={r2.modified_count}')
    except Exception as e:
        log.error(f'Cleanup error: {e}')

seed_db()
cleanup_farm_ids()

# ─────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────
def json_safe(doc: dict) -> dict:
    out = {}
    for k, v in doc.items():
        if k == '_id':
            out['_id'] = str(v)
            continue
        if isinstance(v, datetime):
            out[k] = v.isoformat()
        elif isinstance(v, ObjectId):
            out[k] = str(v)
        else:
            out[k] = v
    return out

def get_user_by_email(email: str):
    if MONGO_OK:
        return users_col.find_one({'email': email})
    for u in DEMO_USERS:
        if u['email'] == email:
            return u
    return None

def make_token(user: dict) -> str:
    payload = {
        'email':     user['email'],
        'role':      user['role'],
        'farm_id':   user.get('farm_id'),
        'farm_name': user.get('farm_name'),
        'language':  user.get('language', 'ar'),
        'exp':       datetime.utcnow() + timedelta(days=7),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm='HS256')

def require_auth(f):
    @wraps(f)
    def wrapped(*args, **kwargs):
        token = request.headers.get('Authorization', '').removeprefix('Bearer ').strip()
        if not token:
            return jsonify({'success': False, 'error': 'Unauthorized'}), 401
        try:
            request.user = jwt.decode(token, SECRET_KEY, algorithms=['HS256'])
        except jwt.ExpiredSignatureError:
            return jsonify({'success': False, 'error': 'Token expired'}), 401
        except Exception:
            return jsonify({'success': False, 'error': 'Invalid token'}), 401
        return f(*args, **kwargs)
    return wrapped

def require_admin(f):
    @wraps(f)
    def wrapped(*args, **kwargs):
        if getattr(request, 'user', {}).get('role') != 'admin':
            return jsonify({'success': False, 'error': 'Forbidden'}), 403
        return f(*args, **kwargs)
    return wrapped

def resolve_farm_id(body_farm_id=None):
    """Get the effective farm_id: clients always use their own, admins can specify."""
    user = getattr(request, 'user', {})
    if user.get('role') == 'admin':
        return body_farm_id or request.args.get('farm_id') or 'henhouse_1'
    return user.get('farm_id') or 'henhouse_1'

def ok(data=None, **kw):
    return jsonify({'success': True, 'data': data, **kw})

def err(msg, code=400):
    return jsonify({'success': False, 'error': msg}), code

# ─────────────────────────────────────────────
# AUTH ROUTES
# ─────────────────────────────────────────────
@app.route('/ping')
def ping():
    return ok('pong')

@app.route('/api/login', methods=['POST'])
def login():
    body  = request.get_json() or {}
    email = body.get('email', '').lower().strip()
    pw    = body.get('password', '').encode()
    user  = get_user_by_email(email)
    if not user:
        return err('Invalid credentials', 401)
    h = user['password']
    if isinstance(h, str): h = h.encode()
    if not bcrypt.checkpw(pw, h):
        return err('Invalid credentials', 401)
    token = make_token(user)
    log.info(f'Login: {email}')
    return ok(data={
        'token': token,
        'user': {
            'email':     user['email'],
            'role':      user['role'],
            'farm_id':   user.get('farm_id'),
            'farm_name': user.get('farm_name'),
            'phone':     user.get('phone', ''),
            'whatsapp':  user.get('whatsapp', ''),
            'language':  user.get('language', 'ar'),
        }
    })

@app.route('/api/auth/change-password', methods=['PUT'])
@require_auth
def change_password():
    body       = request.get_json() or {}
    current_pw = body.get('current_password', '').encode()
    new_pw     = body.get('new_password', '').encode()
    if not current_pw or not new_pw or len(new_pw) < 6:
        return err('New password must be at least 6 characters')
    email = request.user['email']
    user  = get_user_by_email(email)
    if not user:
        return err('User not found', 404)
    h = user['password']
    if isinstance(h, str): h = h.encode()
    if not bcrypt.checkpw(current_pw, h):
        return err('Current password is incorrect', 401)
    new_hash = bcrypt.hashpw(new_pw, bcrypt.gensalt()).decode()
    if MONGO_OK:
        users_col.update_one({'email': email}, {'$set': {'password': new_hash}})
    return ok('Password updated successfully')

@app.route('/api/auth/change-email', methods=['PUT'])
@require_auth
def change_email():
    body      = request.get_json() or {}
    new_email = body.get('new_email', '').lower().strip()
    password  = body.get('password', '').encode()
    if not new_email or '@' not in new_email:
        return err('Invalid email')
    email = request.user['email']
    user  = get_user_by_email(email)
    if not user:
        return err('User not found', 404)
    h = user['password']
    if isinstance(h, str): h = h.encode()
    if not bcrypt.checkpw(password, h):
        return err('Password is incorrect', 401)
    if MONGO_OK and users_col.find_one({'email': new_email}):
        return err('Email already in use')
    if MONGO_OK:
        users_col.update_one({'email': email}, {'$set': {'email': new_email}})
    user['email'] = new_email
    new_token = make_token(user)
    return ok({'token': new_token, 'new_email': new_email})

@app.route('/api/auth/preferences', methods=['PUT'])
@require_auth
def update_preferences():
    body    = request.get_json() or {}
    updates = {}
    if 'language'  in body: updates['language']  = body['language']
    if 'phone'     in body: updates['phone']     = body['phone']
    if 'whatsapp'  in body: updates['whatsapp']  = body['whatsapp']
    if 'farm_name' in body: updates['farm_name'] = body['farm_name']
    if MONGO_OK and updates:
        users_col.update_one({'email': request.user['email']}, {'$set': updates})
    # Return updated user so frontend can refresh token
    user = get_user_by_email(request.user['email']) or {}
    for k, v in updates.items():
        user[k] = v
    new_token = make_token(user)
    return ok({'token': new_token, 'updates': updates})

@app.route('/api/settings', methods=['POST'])
@require_auth
def update_settings():
    body    = request.get_json() or {}
    updates = {}
    if 'phone'    in body: updates['phone']    = body['phone']
    if 'whatsapp' in body: updates['whatsapp'] = body['whatsapp']
    if MONGO_OK and updates:
        users_col.update_one({'email': request.user['email']}, {'$set': updates})
    return ok('Settings saved')

# ─────────────────────────────────────────────
# SENSOR DATA ROUTES
# ─────────────────────────────────────────────
@app.route('/api/sensors/latest')
@require_auth
def sensors_latest():
    farm_id = resolve_farm_id()
    if not MONGO_OK:
        return ok(None)
    try:
        doc = sensors_col.find_one(farm_query(farm_id), sort=[('_id', DESCENDING)])
        if not doc and request.user.get('role') == 'admin':
            doc = sensors_col.find_one(sort=[('_id', DESCENDING)])
        if not doc:
            return ok(None)
        return ok(normalize_doc(doc))
    except Exception as e:
        log.error(f'sensors/latest error: {e}')
        return err(str(e), 500)

@app.route('/api/sensors/history')
@require_auth
def sensors_history():
    farm_id = resolve_farm_id()
    limit   = min(int(request.args.get('limit', 20)), 200)
    if not MONGO_OK:
        return ok([])
    try:
        docs = list(sensors_col.find(farm_query(farm_id), sort=[('_id', DESCENDING)]).limit(limit))
        if not docs and request.user.get('role') == 'admin':
            docs = list(sensors_col.find(sort=[('_id', DESCENDING)]).limit(limit))
        docs.reverse()
        return ok([normalize_doc(d) for d in docs])
    except Exception as e:
        log.error(f'sensors/history error: {e}')
        return err(str(e), 500)

@app.route('/api/sensors/daily-stats')
@require_auth
def daily_stats():
    farm_id = resolve_farm_id()
    days    = int(request.args.get('days', 30))
    if not MONGO_OK:
        return ok([])
    try:
        since    = datetime.utcnow() - timedelta(days=days)
        match    = {
            '$and': [
                {'_id': {'$gte': ObjectId.from_datetime(since)}},
                farm_query(farm_id),
            ]
        }
        pipeline = [
            {'$match': match},
            {'$group': {
                '_id':        {'$substr': [{'$toString': '$_id'}, 0, 8]},
                'avg_temp':   {'$avg': '$temp'},
                'avg_hum':    {'$avg': '$hum'},
                'avg_gas':    {'$avg': {'$ifNull': ['$gas', '$co2']}},
                'pump_on':    {'$sum': {'$cond': ['$pump', 1, 0]}},
                'motor_on':   {'$sum': {'$cond': [{'$ifNull': ['$motor', '$auger_running']}, 1, 0]}},
                'count':      {'$sum': 1},
            }},
            {'$sort': {'_id': 1}},
        ]
        result = list(sensors_col.aggregate(pipeline))
        return ok(result)
    except Exception as e:
        log.error(f'daily-stats error: {e}')
        return err(str(e), 500)

# ─────────────────────────────────────────────
# NOTIFICATIONS
# ─────────────────────────────────────────────
SEVERITY_MAP = {'critical': 'critical', 'warning': 'warning', 'info': 'info'}
SYSTEM_TYPE_MAP = {
    'climate': ['HIGH_TEMP', 'HIGH_HUMIDITY', 'TEMP_C', 'TEMP_W', 'HUM_W', 'HUM_C', 'CO2_C', 'CO2_W'],
    'water':   ['LOW_WATER_TANK', 'LOW_WATER_TROUGH', 'PUMP_BLOCKAGE', 'WATER_LOW', 'WATER_OK', 'PUMP_ON', 'PUMP_BLOCK'],
    'food':    ['LOW_FOOD', 'FOOD_LOW', 'FOOD_OK', 'AUGER_ON'],
    'fire':    ['FIRE', 'GAS', 'FLAME', 'ALARM'],
    'modes':   ['MODE_CHANGE'],
}

@app.route('/api/notifications')
@require_auth
def get_notifications():
    farm_id = resolve_farm_id()
    limit   = min(int(request.args.get('limit', 100)), 500)
    filt    = request.args.get('filter', 'all')
    if not MONGO_OK:
        return ok([])
    try:
        query = {'farm_id': farm_id}
        if filt == 'unread':
            query['read'] = False
        elif filt in ('critical', 'warning', 'info'):
            query['severity'] = filt
        elif filt in SYSTEM_TYPE_MAP:
            query['type'] = {'$in': SYSTEM_TYPE_MAP[filt]}
        elif filt not in ('all', ''):
            query['type'] = filt.upper()
        docs = list(notifs_col.find(query, sort=[('timestamp', DESCENDING)]).limit(limit))
        return ok([json_safe(d) for d in docs])
    except Exception as e:
        return err(str(e), 500)

@app.route('/api/notifications/mark-read', methods=['POST'])
@require_auth
def mark_all_read():
    farm_id = resolve_farm_id()
    if MONGO_OK:
        notifs_col.update_many({'farm_id': farm_id, 'read': False}, {'$set': {'read': True}})
    return ok('Marked all as read')

@app.route('/api/notifications/<notif_id>/mark-read', methods=['POST'])
@require_auth
def mark_one_read(notif_id):
    if MONGO_OK:
        try:
            notifs_col.update_one({'_id': ObjectId(notif_id)}, {'$set': {'read': True}})
        except Exception:
            pass
    return ok('Marked as read')

@app.route('/api/notifications/bulk', methods=['DELETE'])
@require_auth
def delete_notifications_bulk():
    farm_id = resolve_farm_id()
    if not MONGO_OK:
        return err('DB unavailable', 503)
    try:
        body = request.get_json() or {}
        ids  = body.get('ids', [])
        oids = [ObjectId(i) for i in ids if i]
        result = notifs_col.delete_many({'_id': {'$in': oids}, 'farm_id': farm_id})
        return ok({'success': True, 'deleted': result.deleted_count})
    except Exception as e:
        return err(str(e), 500)

@app.route('/api/notifications/clear-read', methods=['DELETE'])
@require_auth
def clear_read_notifications():
    farm_id = resolve_farm_id()
    if not MONGO_OK:
        return err('DB unavailable', 503)
    try:
        result = notifs_col.delete_many({'farm_id': farm_id, 'read': True})
        return ok({'success': True, 'deleted': result.deleted_count})
    except Exception as e:
        return err(str(e), 500)

@app.route('/api/notifications/<notif_id>', methods=['DELETE'])
@require_auth
def delete_notification(notif_id):
    farm_id = resolve_farm_id()
    if not MONGO_OK:
        return err('DB unavailable', 503)
    try:
        result = notifs_col.delete_one({'_id': ObjectId(notif_id), 'farm_id': farm_id})
        if result.deleted_count == 0:
            return err('Not found or access denied', 404)
        return ok({'success': True})
    except Exception as e:
        return err(str(e), 500)

@app.route('/api/push/subscribe', methods=['POST'])
@require_auth
def push_subscribe():
    sub = request.get_json()
    if not sub:
        return err('No subscription data')
    if MONGO_OK:
        users_col.update_one(
            {'email': request.user['email']},
            {'$addToSet': {'push_subscriptions': sub}}
        )
    return ok('Subscribed')

@app.route('/api/push/vapid-public-key')
def vapid_public():
    return ok({'key': VAPID_PUBLIC})

@app.route('/api/push/test', methods=['POST'])
@require_auth
def push_test():
    if not MONGO_OK:
        return err('DB unavailable', 503)
    user = users_col.find_one({'email': request.user['email']})
    if not user:
        return err('User not found', 404)
    subs = user.get('push_subscriptions', [])
    if not subs:
        return err('No push subscriptions found for this user. Please enable push notifications first.')
    if not VAPID_PRIVATE:
        return err('VAPID keys not configured on server')
    sent = 0
    errors = []
    for sub in subs:
        try:
            send_web_push(sub, '🐔 HenHouse Test', 'إشعار تجريبي — Push notifications are working!')
            sent += 1
        except Exception as e:
            errors.append(str(e))
    if sent == 0:
        return err(f'Failed to send: {errors[0] if errors else "Unknown error"}')
    return ok(f'Test notification sent to {sent} device(s)')

# ─────────────────────────────────────────────
# MODES  (single doc per farm with all 3 modes)
# ─────────────────────────────────────────────
@app.route('/api/modes')
@require_auth
def get_modes():
    farm_id  = resolve_farm_id()
    defaults = {'climate': 'auto', 'water': 'auto', 'food': 'auto'}
    if not MONGO_OK:
        return ok(defaults)
    try:
        doc = modes_col.find_one({'farm_id': farm_id})
        if doc:
            defaults['climate'] = doc.get('climate', 'auto')
            defaults['water']   = doc.get('water',   'auto')
            defaults['food']    = doc.get('food',     'auto')
        return ok(defaults)
    except Exception as e:
        return ok({'climate': 'auto', 'water': 'auto', 'food': 'auto'})

@app.route('/api/modes/<system>', methods=['PUT', 'POST'])
@require_auth
def set_mode(system):
    if system not in ('climate', 'water', 'food'):
        return err('Invalid system')
    body   = request.get_json() or {}
    mode   = body.get('mode')
    action = body.get('action')
    value  = body.get('value')

    # Admin can target any farm; clients always use their own
    farm_id = resolve_farm_id(body.get('farm_id'))

    if mode not in ('auto', 'manual', None):
        return err('Invalid mode')

    # Persist to MongoDB — upsert single doc per farm
    if MONGO_OK and mode:
        modes_col.update_one(
            {'farm_id': farm_id},
            {'$set': {
                'farm_id':    farm_id,
                system:       mode,
                'updated_at': datetime.utcnow().isoformat(),
            }},
            upsert=True
        )

    # MQTT command to Arduino
    cmd = {'farm_id': farm_id, 'system': system, 'mode': mode or 'manual'}
    if action:         cmd['action'] = action
    if value is not None: cmd['value']  = value
    publish_command(cmd, farm_id)

    # SocketIO mode update to correct room
    socketio.emit('mode_update', {'system': system, 'mode': mode or 'manual',
                                  'action': action, 'value': value}, room=farm_id)
    socketio.emit('mode_update', {'system': system, 'mode': mode or 'manual',
                                  'action': action, 'value': value}, room='admin')

    # In-app notification for mode change
    if mode:
        notif = {
            'farm_id':   farm_id,
            'type':      'MODE_CHANGE',
            'severity':  'info',
            'title':     f'⚙️ {system.capitalize()} System',
            'message':   f'{system.capitalize()} switched to {mode.upper()} mode',
            'value':     None,
            'timestamp': datetime.utcnow().isoformat(),
            'read':      False,
        }
        notif_id = None
        if MONGO_OK:
            try:
                result = notifs_col.insert_one(notif.copy())
                notif_id = str(result.inserted_id)
            except: pass
        notif['_id'] = notif_id
        socketio.emit('notification', notif, room=farm_id)
        socketio.emit('notification', notif, room='admin')

    return ok({'system': system, 'mode': mode, 'action': action, 'value': value})

# ─────────────────────────────────────────────
# ADMIN
# ─────────────────────────────────────────────
@app.route('/api/admin/farms')
@require_auth
@require_admin
def admin_farms():
    farms = []
    if MONGO_OK:
        for u in users_col.find({'role': 'client'}, {'password': 0, '_id': 0, 'push_subscriptions': 0}):
            farm_id = u.get('farm_id')
            latest = sensors_col.find_one(farm_query(farm_id), sort=[('_id', DESCENDING)])
            online = False
            last_seen = None
            if latest:
                ts = latest.get('timestamp') or latest.get('created_at')
                if isinstance(ts, datetime):
                    diff = (datetime.utcnow() - ts).total_seconds()
                    online = diff < 300
                    last_seen = ts.isoformat()
            alert_count = 0
            try:
                alert_count = notifs_col.count_documents({
                    'farm_id': farm_id,
                    'read': False,
                    'severity': {'$in': ['critical', 'warning']},
                })
            except Exception:
                pass
            farms.append({
                'farm_id':    farm_id,
                'farm_name':  u.get('farm_name', farm_id),
                'email':      u.get('email'),
                'phone':      u.get('phone', ''),
                'whatsapp':   u.get('whatsapp', ''),
                'online':     online,
                'last_seen':  last_seen,
                'alert_count': alert_count,
                'temp':       latest.get('temp') if latest else None,
                'hum':        latest.get('hum')  if latest else None,
            })
    return ok(farms)

@app.route('/api/admin/users', methods=['POST'])
@require_auth
@require_admin
def admin_create_user():
    if not MONGO_OK:
        return err('DB unavailable', 503)
    body = request.get_json() or {}
    email     = body.get('email', '').lower().strip()
    password  = body.get('password', '')
    farm_id   = body.get('farm_id', '').strip()
    farm_name = body.get('farm_name', '').strip()
    phone     = body.get('phone', '').strip()
    whatsapp  = body.get('whatsapp', '').strip()
    if not email or '@' not in email:
        return err('Invalid email')
    if not password or len(password) < 6:
        return err('Password must be at least 6 characters')
    if not farm_id:
        return err('Farm ID is required')
    if users_col.find_one({'email': email}):
        return err('Email already in use')
    hashed = bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()
    new_user = {
        'email':    email,
        'password': hashed,
        'role':     'client',
        'farm_id':  farm_id,
        'farm_name': farm_name or farm_id,
        'phone':    phone,
        'whatsapp': whatsapp,
        'language': 'ar',
        'push_subscriptions': [],
    }
    users_col.insert_one(new_user)
    log.info(f'Admin created user: {email} farm={farm_id}')
    return ok({'email': email, 'farm_id': farm_id, 'farm_name': farm_name or farm_id})

# ─────────────────────────────────────────────
# AI Assistant (rule-based)
# ─────────────────────────────────────────────
@app.route('/api/ai/chat', methods=['POST'])
@require_auth
def ai_chat():
    body    = request.get_json() or {}
    message = body.get('message', '').strip()
    sensor  = body.get('sensor_data', {})

    temp   = sensor.get('temperature', sensor.get('temp', '--'))
    hum    = sensor.get('humidity',    sensor.get('hum',  '--'))
    gas    = sensor.get('gas',  '--')
    tank   = sensor.get('water_level_main',   '--')
    trough = sensor.get('water_level_trough', '--')
    flame  = sensor.get('fire', False)

    warnings = []
    if isinstance(temp, (int, float)) and temp >= 35:
        warnings.append(f'⚠️ درجة الحرارة حرجة ({temp}°C)! يُنصح بتشغيل المروحة وفتح النوافذ فوراً.')
    if isinstance(tank, (int, float)) and tank < 20:
        warnings.append(f'⚠️ خزان المياه الرئيسي منخفض ({tank}%)! تحقق من المضخة.')
    if isinstance(gas, (int, float)) and gas > 400:
        warnings.append(f'⚠️ مستوى الغاز مرتفع ({gas})! تهوية فورية.')
    if flame:
        warnings.append('🔥 تحذير: تم اكتشاف لهب! يُرجى التحقق فوراً.')

    reply = f"""📊 **تحليل بيانات المزرعة:**
• الحرارة: {temp}°C | الرطوبة: {hum}%
• الغاز (CO₂/MQ-2): {gas} | اكتشاف اللهب: {'🔥 نعم' if flame else '✅ لا'}
• خزان المياه: {tank}% | المشرب: {trough}%

{chr(10).join(warnings) if warnings else '✅ جميع القيم ضمن الحدود الطبيعية.'}

💬 استفسارك: "{message}"

{'يُنصح باتخاذ إجراء فوري للنقاط المُشار إليها.' if warnings else 'هل تريد أن أشرح أي قراءة بالتفصيل؟'}"""

    return ok({'reply': reply})

@app.route('/api/assistant', methods=['POST'])
@require_auth
def assistant():
    """Floating chicken assistant — rule-based, bilingual."""
    body     = request.get_json() or {}
    message  = body.get('message', '').strip().lower()
    lang     = body.get('lang', 'ar')
    farm_id  = resolve_farm_id()

    # Fetch latest sensor data
    sensor = {}
    if MONGO_OK:
        doc = sensors_col.find_one(farm_query(farm_id), sort=[('_id', DESCENDING)])
        if doc:
            sensor = json_safe(doc)

    temp   = sensor.get('temp')
    hum    = sensor.get('hum')
    flame  = bool(sensor.get('flame') or sensor.get('fire', False))
    gas    = sensor.get('gas') or sensor.get('co2')
    tank   = sensor.get('tank_pct')
    trough = sensor.get('trough_pct')

    # Active alerts
    active_alerts = []
    if MONGO_OK:
        recent = list(notifs_col.find({'farm_id': farm_id, 'read': False},
                                       sort=[('timestamp', DESCENDING)]).limit(5))
        active_alerts = [r.get('title', '') for r in recent]

    is_ar = lang == 'ar'

    # Rule-based responses
    farm_status_keys = ['حالة المزرعة', 'status', 'farm status', 'كيف المزرعة', 'ما حال']
    alert_keys       = ['تنبيه', 'تنبيهات', 'alert', 'alerts', 'warning', 'تحذير']
    support_keys     = ['دعم', 'مساعدة', 'support', 'help', 'تواصل', 'اتصال', 'contact']

    if any(k in message for k in farm_status_keys):
        if is_ar:
            reply = f"🐔 **حالة المزرعة الآن:**\n🌡️ الحرارة: {temp or '--'}°C | 💧 الرطوبة: {hum or '--'}%\n🛢️ خزان المياه: {tank or '--'}% | 🪣 المشرب: {trough or '--'}%\n{'🔥 تحذير: تم اكتشاف لهب!' if flame else '✅ لا يوجد لهب'}"
        else:
            reply = f"🐔 **Farm Status:**\n🌡️ Temp: {temp or '--'}°C | 💧 Humidity: {hum or '--'}%\n🛢️ Main Tank: {tank or '--'}% | 🪣 Trough: {trough or '--'}%\n{'🔥 FIRE DETECTED!' if flame else '✅ No fire detected'}"

    elif any(k in message for k in alert_keys):
        if active_alerts:
            alerts_text = '\n'.join(f'• {a}' for a in active_alerts)
            reply = ('🔔 **التنبيهات النشطة:**\n' if is_ar else '🔔 **Active Alerts:**\n') + alerts_text
        else:
            reply = '✅ لا توجد تنبيهات نشطة حالياً.' if is_ar else '✅ No active alerts at the moment.'

    elif any(k in message for k in support_keys):
        reply = ('للتواصل مع فريق الدعم:\n📧 البريد الإلكتروني: henhousesupport@gmail.com\n📞 الهاتف / واتساب: 0657289520\nنحن هنا لمساعدتك! 🐔'
                 if is_ar else
                 'Contact our support team:\n📧 Email: henhousesupport@gmail.com\n📞 Phone / WhatsApp: +213 065 728 9520\nWe\'re here to help! 🐔')

    else:
        reply = ('🐔 يمكنني مساعدتك في:\n• "ما حالة المزرعة؟"\n• "هل هناك تنبيهات؟"\n• "تواصل مع الدعم"'
                 if is_ar else
                 '🐔 I can help with:\n• "Farm status"\n• "Any alerts?"\n• "Contact support"')

    return ok({'reply': reply})

# ─────────────────────────────────────────────
# WebSocket
# ─────────────────────────────────────────────
@socketio.on('connect')
def on_connect(auth):
    token = (auth or {}).get('token', '')
    if not token:
        return False
    try:
        user = jwt.decode(token, SECRET_KEY, algorithms=['HS256'])
        room = user.get('farm_id') or 'admin'
        join_room(room)
        if user.get('role') == 'admin':
            join_room('admin')
        if MONGO_OK:
            farm_id = user.get('farm_id') or 'henhouse_1'
            doc = sensors_col.find_one(farm_query(farm_id), sort=[('_id', DESCENDING)])
            if not doc and user.get('role') == 'admin':
                doc = sensors_col.find_one(sort=[('_id', DESCENDING)])
            if doc:
                data = json_safe(doc)
                data['online'] = True
                emit('sensor_update', data)
        log.info(f'WS connect: {user["email"]}')
    except Exception as e:
        log.error(f'WS connect error: {e}')
        return False

@socketio.on('command')
def on_command(data):
    system  = data.get('system')
    action  = data.get('action')
    value   = data.get('value')
    farm_id = data.get('farm_id', 'henhouse_1')

    cmd = {'farm_id': farm_id}
    if system == 'climate':
        if action == 'fan':
            cmd.update({'action': 'fan',    'value': bool(value)})
        elif action == 'windows':
            cmd.update({'action': 'window', 'value': int(value)})
    elif system == 'water':
        if action == 'pump':
            cmd.update({'action': 'pump',  'value': bool(value)})
    elif system == 'food':
        if action == 'auger':
            cmd.update({'action': 'auger', 'value': bool(value)})

    if 'action' in cmd:
        publish_command(cmd, farm_id)
        # Echo back so UI updates immediately without waiting for next sensor poll
        socketio.emit('command_ack', {'system': system, 'action': action, 'value': value}, room=farm_id)
        socketio.emit('command_ack', {'system': system, 'action': action, 'value': value}, room='admin')

# ─────────────────────────────────────────────
# Keep-alive ping for Render free tier
# ─────────────────────────────────────────────
def keep_alive():
    while True:
        time.sleep(840)
        try:
            url = os.environ.get('RENDER_EXTERNAL_URL')
            if url:
                http_requests.get(f'{url}/ping', timeout=10)
                log.info('Keep-alive ping sent')
        except Exception:
            pass

threading.Thread(target=keep_alive, daemon=True).start()

# ─────────────────────────────────────────────
# Serve React build in production (catch-all)
# ─────────────────────────────────────────────
@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
def serve_react(path):
    if not os.path.isdir(frontend_build):
        return jsonify({'error': 'Dev mode — no build found'}), 404
    if path and os.path.exists(os.path.join(frontend_build, path)):
        return send_from_directory(frontend_build, path)
    return send_from_directory(frontend_build, 'index.html')

# ─────────────────────────────────────────────
# Background thread: poll MongoDB → emit SocketIO
# ─────────────────────────────────────────────
_last_doc_id = None

def poll_mongodb():
    """Poll MongoDB every 10 s (matches Arduino send interval).
    Emits sensor_update only when a new document is detected."""
    global _last_doc_id
    while True:
        try:
            eventlet.sleep(10)
            if not MONGO_OK:
                continue
            # Get the very latest document across all farms
            doc = sensors_col.find_one(sort=[('_id', DESCENDING)])
            if not doc:
                continue
            doc_id = str(doc['_id'])
            if doc_id == _last_doc_id:
                continue          # nothing new
            _last_doc_id = doc_id
            farm_id = doc.get('farm_id') or doc.get('device_id', 'henhouse_1')
            data = json_safe(doc)
            data['online'] = True
            socketio.emit('sensor_update', data, room=farm_id)
            socketio.emit('sensor_update', data, room='admin')
        except Exception as e:
            log.error(f'Poll thread error: {e}')

# ─────────────────────────────────────────────
# Main
# ─────────────────────────────────────────────
if __name__ == '__main__':
    init_mqtt()
    eventlet.spawn(poll_mongodb)
    port = int(os.environ.get('PORT', 8000))
    socketio.run(app, host='0.0.0.0', port=port, debug=False)
