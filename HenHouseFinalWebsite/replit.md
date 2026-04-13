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
HenHouseWebsite/HenHouse/
  frontend/         — React Vite app (port 5000, host 0.0.0.0, allowedHosts: true)
    src/
      context/      — AuthContext, LanguageContext, FarmContext
      pages/        — Login, Dashboard, Climate, Water, Food, Fire, Notifications, Settings, AI, Admin
      components/   — Layout, ControlPanel, SVG diagrams
    public/
      sw.js         — Service worker for web push notifications
    vite.config.js  — Proxies /api and /socket.io to backend (localhost:8000)
  backend/
    app.py          — Flask main: auth, sensors API, notifications, modes, WebSocket, MQTT publish
    requirements.txt
```

## Replit Workflows
- **Backend**: `cd HenHouseWebsite/HenHouse/backend && python app.py` (port 8000, console)
- **Start application**: `cd HenHouseWebsite/HenHouse/frontend && npm run dev` (port 5000, webview)

## Deployment (Production)
- **Build**: `cd HenHouseWebsite/HenHouse/frontend && npm install && npm run build`
- **Run**: `cd HenHouseWebsite/HenHouse/backend && python app.py`
- Backend serves React build from `../frontend/dist` in production

## Credentials
- **Admin**: admin@henhouse.com / admin123
- **Client**: client@henhouse.com / client123

## Sensor Document Schema (sensors_log — new format)
```json
{
  "farm_id": "henhouse_1",
  "timestamp": 16,
  "temp": 23.4, "hum": 52.4,
  "out_temp": 20, "out_hum": 15,
  "tank_pct": 100, "trough_pct": 100,
  "food_pct": 50,
  "flow_lpm": 0.0,
  "flame": false, "gas": 122,
  "pump": false, "fan": false,
  "window": false, "motor": false,
  "uptime": 25
}
```

## Notification Sources
- **Arduino → bridge.py → MongoDB**: Hardware alerts (fire, gas, temp, water, food)
- **Flask → MongoDB**: Mode changes and manual control actions only
- Flask does NOT generate sensor-threshold notifications

## bridge.py (Render)
- Subscribes to `mouna/farm/sensors` (saves to sensors_log)
- Subscribes to `henhouse/alerts` (enriches and saves to notifications)
- Sends web push + SMS/WhatsApp for critical alerts
- 10-minute cooldown per alert type per farm
- File: `HenHouseWebsite/HenHouse/bridge.py`

## External Services
- **MongoDB**: `mongodb+srv://HenHouse_db_user:Mouna1817@cluster0.cgzyo5y.mongodb.net/` (HenHouse_db)
- **MQTT**: `w150161e.ala.eu-central-1.emqxsl.com:8883` (TLS)
- **Twilio**: needs TWILIO_SID, TWILIO_TOKEN, TWILIO_FROM env vars (optional)
- **VAPID**: needs VAPID_PUBLIC, VAPID_PRIVATE env vars (optional, for web push)

## Design System
- Background: #1a0f00 | Cards: #2d1a00 | Primary: #ff8c00 | Secondary: #d4a054
- Fonts: Tajawal (Arabic), Poppins (English)
- Full RTL Arabic (default) + LTR English toggle
