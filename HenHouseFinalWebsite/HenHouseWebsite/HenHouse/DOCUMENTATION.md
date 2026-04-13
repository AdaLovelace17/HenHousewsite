# HenHouse — System Documentation

## How Data Flows Through the System

### 1. Data Collection (bridge.py on Render)
- Arduino reads sensors every 10 seconds
- Arduino publishes JSON to EMQX MQTT broker on topic `mouna/farm/sensors`
- bridge.py on Render.com subscribes to this topic
- bridge.py receives the JSON and inserts it into MongoDB `sensors_log` collection
- bridge.py also checks thresholds and saves alerts to `notifications` collection
- This process runs 24/7 independently of the dashboard

### 2. Data Display (Flask on Replit/Render)
- When user opens the dashboard, React calls `GET /api/sensors/latest?farm_id=henhouse_1`
- Flask queries MongoDB: `db.sensors_log.find_one({"device_id": farm_id}, sort=[("created_at", -1)])`
- Flask returns the most recent sensor document as JSON
- React displays the values in the sensor cards

### 3. Real-time Updates (WebSocket)
- A background thread in Flask runs every 5 seconds
- It queries MongoDB for the latest sensor reading
- If the reading is newer than the last one sent, it emits a SocketIO event to all connected clients in that farm's room
- React receives the event and updates the UI without page refresh

### 4. Historical Charts
- React calls `GET /api/sensors/history?farm_id=henhouse_1&limit=20`
- Flask queries: `db.sensors_log.find({"device_id": farm_id}).sort("created_at", -1).limit(20)`
- Returns array of last 20 readings → React passes to Chart.js

### 5. Notifications
- Saved by bridge.py when thresholds are crossed
- React calls `GET /api/notifications?farm_id=henhouse_1`
- Flask queries: `db.notifications.find({"farm_id": farm_id}).sort("timestamp", -1)`
- Real-time: when bridge.py saves a new notification, Flask background thread detects it and emits via WebSocket

### 6. Mode Settings
- Stored in MongoDB `mode_settings` collection: one document per farm
- On login: React calls `GET /api/modes?farm_id=henhouse_1`
- Flask returns: `{"climate": "auto", "water": "manual", "food": "auto"}`
- When user changes mode: `PUT /api/modes/climate` → Flask updates MongoDB + publishes MQTT command to Arduino

---

## API Reference

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/login` | Login with email + password, returns JWT token |
| PUT | `/api/auth/change-password` | Change password (requires current password) |
| PUT | `/api/auth/change-email` | Change email (requires password confirmation) |
| PUT | `/api/auth/preferences` | Update language, phone, whatsapp, farm_name |

### Sensor Data
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/sensors/latest` | Latest sensor reading for current farm |
| GET | `/api/sensors/history?limit=20` | Last N readings for charts |
| GET | `/api/sensors/daily-stats?days=30` | Daily averages for analytics |

### Notifications
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/notifications?filter=all` | Get notifications (filters: all, unread, critical, warning, info, climate, water, fire, food, modes) |
| POST | `/api/notifications/mark-read` | Mark all notifications as read |
| POST | `/api/notifications/:id/mark-read` | Mark one notification as read |
| DELETE | `/api/notifications/:id` | Delete one notification |
| DELETE | `/api/notifications/bulk` | Delete multiple by IDs |
| DELETE | `/api/notifications/clear-read` | Delete all read notifications |

### Push Notifications
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/push/vapid-public-key` | Get VAPID public key for browser subscription |
| POST | `/api/push/subscribe` | Save push subscription from browser |
| POST | `/api/push/test` | Send a test push to current user's subscription |

### Modes & Control
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/modes` | Get current mode settings for farm |
| PUT | `/api/modes/:system` | Set mode (climate/water/food) — publishes MQTT command |

### Admin (admin role only)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/farms` | List all farms with status, sensor data, and alert counts |
| POST | `/api/admin/users` | Create a new client user + farm |

---

## Notification Types & Filter Categories

| Type | Category | Severity |
|------|----------|----------|
| FIRE, FLAME, ALARM | fire | critical |
| GAS | fire | critical |
| HIGH_TEMP, TEMP_C, TEMP_W | climate | warning |
| HIGH_HUMIDITY, HUM_C, HUM_W | climate | warning |
| CO2_C, CO2_W | climate | warning |
| LOW_WATER_TANK, WATER_LOW | water | warning |
| LOW_WATER_TROUGH, WATER_OK | water | info |
| PUMP_ON, PUMP_BLOCK, PUMP_BLOCKAGE | water | warning |
| LOW_FOOD, FOOD_LOW, FOOD_OK, AUGER_ON | food | info/warning |
| MODE_CHANGE | modes | info |

> **Important:** `MODE_CHANGE` notifications belong **only** to the `modes` and `all` filter categories — never to `climate`, `water`, `food`, or `fire`.

---

## User Roles

| Role | Capabilities |
|------|-------------|
| `admin` | See all farms, manage users, access admin panel, view all notifications |
| `client` | See only their assigned farm, manage their own settings |

---

## Environment Variables

| Variable | Description |
|----------|-------------|
| `MONGO_URI` | MongoDB Atlas connection string |
| `SECRET_KEY` | JWT signing secret |
| `VAPID_PRIVATE` | VAPID private key for web push |
| `VAPID_PUBLIC` | VAPID public key for web push |
| `VAPID_EMAIL` | Contact email for VAPID |
| `TWILIO_SID` | Twilio account SID for SMS/WhatsApp |
| `TWILIO_TOKEN` | Twilio auth token |
| `TWILIO_FROM` | Twilio sender phone number |
| `MQTT_HOST` | EMQX broker host |
| `MQTT_PORT` | EMQX broker port (default: 8883) |
| `MQTT_USER` | MQTT username |
| `MQTT_PASS` | MQTT password |
