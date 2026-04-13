## Deploy to Render

1. Push code to GitHub
2. Go to render.com → New Web Service
3. Connect GitHub repo
4. Render auto-detects render.yaml
5. Add all environment variables in Render dashboard
6. Deploy

## Environment Variables Required
- MONGO_URI
- JWT_SECRET / SECRET_KEY
- MQTT_HOST, MQTT_PORT, MQTT_USER, MQTT_PASS
- VAPID_PUBLIC, VAPID_PRIVATE
- TWILIO_SID, TWILIO_TOKEN, TWILIO_FROM
