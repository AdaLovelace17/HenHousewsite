#!/bin/bash
# Start backend in background
cd /home/runner/workspace/HenHouse/backend && python3 app.py &
BACKEND_PID=$!
echo "Backend started (PID: $BACKEND_PID)"

# Wait a moment for backend to start
sleep 2

# Start frontend
cd /home/runner/workspace/HenHouse/frontend && npm run dev
