# HenHouse - IoT Poultry Farm Dashboard

## Project Overview
An IoT poultry farm monitoring and control dashboard. Each client sees their own farm's data; the admin sees all farms. Real-time monitoring of climate, water, food, and fire safety systems.

## Architecture
- **Frontend**: React + Vite (port 5000) — dark Arabic/English RTL/LTR UI
- **Backend**: Python Flask + SocketIO (port 8000) — REST API + WebSocket
- **Database**: MongoDB Atlas (HenHouse_db)
- **IoT Bridge**: Separate Python process running on Render.com — subscribes to MQTT, saves to MongoDB. Flask only READS from MongoDB and PUBLISHES commands.
- **MQTT**: EMQX Broker — Flask publishes commands, bridge handles sensor subscriptions

## Directory Structure
```
frontend/         — React Vite app (port 5000)
  src/
    context/      — AuthContext, LanguageContext, FarmContext (with normalizeDoc)
    pages/        — Login, Dashboard, Climate, Water, Food, Fire, Notifications, Settings, AI, Admin
    components/   — Layout, ControlPanel, SVG diagrams (ClimateSVG, WaterSVG, FoodSVG, FireSVG)
  public/
    sw.js         — Service worker for web push notifications
backend/
  app.py          — Flask main: auth, sensors API, notifications, modes, WebSocket, MQTT publish
start.sh          — Startup script (backend port 8000, frontend port 5000)
```

## Credentials
- **Admin**: admin@henhouse.com / admin123
- **Client**: client@henhouse.com / client123

## MongoDB Collections
- `users` — user accounts (email, bcrypt hash, role, farm_id, phone, whatsapp, language, push_subscriptions)
- `sensors_log` — raw Arduino data (temp, hum, fire, flow, pump, water_dist, device_id, created_at)
- `notifications` — alert history (farm_id, type, severity, title, message, value, timestamp, read)
- `mode_settings` — control mode per system (farm_id, system, mode, changed_at)

## MongoDB Field Mapping (sensors_log)
The actual Arduino/bridge saves these fields:
- `temp` → temperature (°C)
- `hum` → humidity (%)
- `fire` → flame detected (boolean)
- `flow` → flow rate (pulses or L/min)
- `pump` → pump state (boolean)
- `water_dist` → distance to water surface in cm (converted to % using TANK_MIN=5cm, TANK_MAX=25cm)
- `fan`, `window`, `gas` → when available from newer Arduino firmware

## Alert Thresholds (from Arduino code)
- `temp >= 35°C` → HIGH_TEMP alert
- `flame = true` → FIRE alert (critical — triggers SMS + WhatsApp)
- `gas > 400` → GAS alert (critical — triggers SMS + WhatsApp)
- `tank_pct < 20%` → LOW_WATER_TANK
- `trough_pct < 20%` → LOW_WATER_TROUGH
- Cooldown: 10 minutes per alert type per farm

## Notification System (3 Levels)
1. **In-app (WebSocket)**: instant via SocketIO `notification` event → toast + notification center
2. **Web Push**: via service worker + VAPID (requires VAPID_PUBLIC/VAPID_PRIVATE env vars)
3. **SMS + WhatsApp** (Twilio): only for FIRE and GAS critical alerts (requires TWILIO_SID, TWILIO_TOKEN, TWILIO_FROM)

## API Endpoints
- `POST /api/login` — JWT login
- `PUT /api/auth/change-password` — change password (bcrypt verify + update)
- `PUT /api/auth/change-email` — change email (password verify + uniqueness check + new JWT)
- `PUT /api/auth/preferences` — save language, phone, whatsapp
- `GET /api/sensors/latest` — latest sensor reading from MongoDB
- `GET /api/sensors/history?limit=20` — last N readings for charts
- `GET /api/sensors/daily-stats?days=30` — aggregated daily averages
- `GET /api/notifications?limit=50&filter=all` — paginated notification history
- `POST /api/notifications/mark-read` — mark all as read
- `POST /api/push/subscribe` — save push subscription to user doc
- `GET /api/push/vapid-public-key` — public VAPID key for browser
- `GET /api/modes?farm_id=...` — get current auto/manual modes
- `PUT /api/modes/<system>` — set mode, save to DB, publish MQTT command
- `GET /api/admin/farms` — admin only: all client farms + status
- `POST /api/ai/chat` — AI analysis of current sensor data

## MQTT Topics
- `mouna/farm/app_commands` → Flask publishes commands here
- `mouna/farm/arduino_actuators` → Also published (for direct Arduino)
- Bridge (on Render) subscribes to `mouna/farm/sensors` and saves to MongoDB

## External Services
- **MongoDB**: `mongodb+srv://HenHouse_db_user:Mouna1817@cluster0.cgzyo5y.mongodb.net/` (HenHouse_db)
- **MQTT**: `w150161e.ala.eu-central-1.emqxsl.com:8883` (TLS)
- **Twilio**: needs TWILIO_SID, TWILIO_TOKEN, TWILIO_FROM env vars
- **VAPID**: needs VAPID_PUBLIC, VAPID_PRIVATE env vars (generate with pywebpush)

## Design System
- Background: #1a0f00 | Cards: #2d1a00 | Primary: #ff8c00 | Secondary: #d4a054
- Fonts: Tajawal (Arabic), Poppins (English)
- Full RTL Arabic (default) + LTR English toggle — saved to MongoDB + localStorage

## Running
`start.sh` runs both:
1. Flask backend → port 8000
2. Vite frontend → port 5000 (proxies /api and /socket.io to backend)
