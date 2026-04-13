import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useAuth } from './AuthContext';
import { io } from 'socket.io-client';

const FarmContext = createContext(null);

// Return val if it's a valid number in [lo, hi], else null.
// Arduino sends -1 as "no reading"; negatives and out-of-range values are treated as null.
function validNum(val, lo = null, hi = null) {
  if (val == null) return null;
  const v = parseFloat(val);
  if (isNaN(v) || v < 0) return null;
  if (lo !== null && v < lo) return null;
  if (hi !== null && v > hi) return null;
  return v;
}

// Map raw MongoDB/Arduino fields → UI field names (new schema)
export function normalizeDoc(doc) {
  if (!doc) return null;
  return {
    farm_id:    doc.farm_id    || doc.device_id  || null,
    temp:       validNum(doc.temp,       -20, 70),
    hum:        validNum(doc.hum,          0, 100),
    out_temp:   validNum(doc.out_temp,   -20, 70),
    out_hum:    validNum(doc.out_hum,      0, 100),
    tank_pct:   validNum(doc.tank_pct,     0, 100),
    trough_pct: validNum(doc.trough_pct,   0, 100),
    food_pct:   validNum(doc.food_pct,     0, 100),
    flow_lpm:   validNum(doc.flow_lpm ?? doc.flow, 0),
    flame:      !!(doc.flame   || doc.fire),
    gas:        validNum(doc.gas ?? doc.co2, 0),
    pump:       !!doc.pump,
    fan:        !!doc.fan,
    window:     !!(doc.window  || doc.windows_open),
    motor:      !!(doc.motor   || doc.auger_running),
    uptime:     validNum(doc.uptime, 0),
    online:     doc.online     ?? true,
    timestamp:  doc.timestamp  || doc.created_at || null,
  };
}

export function FarmProvider({ children }) {
  const { token, user } = useAuth();
  const [sensorData, setSensorData]   = useState(normalizeDoc({}));
  const [historyData, setHistoryData] = useState([]);
  const [climateMode, setClimateMode] = useState('auto');
  const [waterMode,   setWaterMode]   = useState('auto');
  const [foodMode,    setFoodMode]    = useState('auto');
  const [notifications, setNotifications] = useState([]);
  const [connected, setConnected] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const socketRef = useRef(null);

  // ── Fetch real data ────────────────────────────────────
  const fetchData = (tok, farmId) => {
    const headers = { Authorization: `Bearer ${tok}` };
    const farm_id = farmId || 'henhouse_1';

    fetch(`/api/sensors/latest?farm_id=${farm_id}`, { headers })
      .then(r => r.json())
      .then(d => { if (d.success && d.data) setSensorData(normalizeDoc(d.data)); })
      .catch(() => {});

    fetch(`/api/sensors/history?farm_id=${farm_id}&limit=20`, { headers })
      .then(r => r.json())
      .then(d => { if (d.success && d.data) setHistoryData(d.data.map(normalizeDoc)); })
      .catch(() => {});

    fetch(`/api/notifications?farm_id=${farm_id}&limit=100`, { headers })
      .then(r => r.json())
      .then(d => { if (d.success && d.data) setNotifications(d.data); })
      .catch(() => {});

    fetch(`/api/modes?farm_id=${farm_id}`, { headers })
      .then(r => r.json())
      .then(d => {
        if (d.success && d.data) {
          setClimateMode(d.data.climate || 'auto');
          setWaterMode(d.data.water   || 'auto');
          setFoodMode(d.data.food     || 'auto');
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!token) return;
    fetchData(token, user?.farm_id);
  }, [token]);

  const refresh = () => {
    if (!token || refreshing) return;
    setRefreshing(true);
    fetchData(token, user?.farm_id);
    setTimeout(() => setRefreshing(false), 1000);
  };

  // ── WebSocket ──────────────────────────────────────────
  useEffect(() => {
    if (!token) return;

    const socket = io('/', {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect',    () => setConnected(true));
    socket.on('disconnect', () => {
      setConnected(false);
      setSensorData(prev => ({ ...prev, online: false }));
    });

    socket.on('sensor_update', (raw) => {
      setSensorData(normalizeDoc({ ...raw, online: true }));
    });

    socket.on('notification', (notif) => {
      setNotifications(prev => [notif, ...prev].slice(0, 200));
    });

    socket.on('mode_update', (data) => {
      if (data.system === 'climate') setClimateMode(data.mode);
      if (data.system === 'water')   setWaterMode(data.mode);
      if (data.system === 'food')    setFoodMode(data.mode);
    });

    // Optimistic ack from backend after command
    socket.on('command_ack', (data) => {
      const { system, action, value } = data;
      setSensorData(prev => {
        if (system === 'climate' && action === 'fan')
          return { ...prev, fan: !!value };
        if (system === 'climate' && action === 'windows')
          return { ...prev, window: value > 0 };
        if (system === 'water' && action === 'pump')
          return { ...prev, pump: !!value };
        if (system === 'food' && action === 'auger')
          return { ...prev, motor: !!value };
        return prev;
      });
    });

    return () => socket.disconnect();
  }, [token]);

  // sendCommand: emit via WebSocket AND optimistically update local state
  const sendCommand = (system, action, value) => {
    const farm_id = user?.farm_id || 'henhouse_1';
    if (socketRef.current) {
      socketRef.current.emit('command', { system, action, value, farm_id });
    }
    // Optimistic update immediately
    setSensorData(prev => {
      if (system === 'climate' && action === 'fan')
        return { ...prev, fan: !!value };
      if (system === 'climate' && action === 'windows')
        return { ...prev, window: value > 0 };
      if (system === 'water' && action === 'pump')
        return { ...prev, pump: !!value };
      if (system === 'food' && action === 'auger')
        return { ...prev, motor: !!value };
      return prev;
    });
  };

  const changeMode = async (system, mode) => {
    try {
      const res = await fetch(`/api/modes/${system}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ mode }),
      });
      if (res.ok) {
        if (system === 'climate') setClimateMode(mode);
        if (system === 'water')   setWaterMode(mode);
        if (system === 'food')    setFoodMode(mode);
      }
    } catch (e) {}
  };

  const markAllRead = async () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    try {
      await fetch('/api/notifications/mark-read', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {}
  };

  const markOneRead = async (notifId) => {
    setNotifications(prev =>
      prev.map(n => (n._id === notifId ? { ...n, read: true } : n))
    );
    try {
      await fetch(`/api/notifications/${notifId}/mark-read`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {}
  };

  const deleteNotif = async (notifId) => {
    setNotifications(prev => prev.filter(n => n._id !== notifId));
    try {
      await fetch(`/api/notifications/${notifId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {}
  };

  const deleteReadNotifs = async () => {
    setNotifications(prev => prev.filter(n => !n.read));
    try {
      await fetch('/api/notifications/clear-read', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {}
  };

  const deleteAllNotifs = async () => {
    const ids = notifications.map(n => n._id).filter(Boolean);
    setNotifications([]);
    try {
      await fetch('/api/notifications/bulk', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ ids }),
      });
    } catch {}
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <FarmContext.Provider value={{
      sensorData, historyData,
      climateMode, waterMode, foodMode,
      notifications, unreadCount,
      connected,
      refresh, refreshing,
      sendCommand, changeMode,
      markAllRead, markOneRead,
      deleteNotif, deleteReadNotifs, deleteAllNotifs,
    }}>
      {children}
    </FarmContext.Provider>
  );
}

export function useFarm() {
  return useContext(FarmContext);
}
