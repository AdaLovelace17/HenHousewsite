import React, { useState, useEffect } from 'react';
import { useFarm } from '../context/FarmContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import './NotificationsPage.css';

const TYPE_META = {
  FIRE:             { icon: '🔥', label: 'Fire',       system: 'fire' },
  FLAME:            { icon: '🔥', label: 'Fire',       system: 'fire' },
  ALARM:            { icon: '🚨', label: 'Alarm',      system: 'fire' },
  HIGH_TEMP:        { icon: '🌡️', label: 'Temperature', system: 'climate' },
  TEMP_C:           { icon: '🌡️', label: 'Temperature', system: 'climate' },
  TEMP_W:           { icon: '🌡️', label: 'Temperature', system: 'climate' },
  GAS:              { icon: '☁️', label: 'Gas/CO₂',    system: 'fire' },
  CO2_C:            { icon: '☁️', label: 'CO₂',        system: 'climate' },
  CO2_W:            { icon: '☁️', label: 'CO₂',        system: 'climate' },
  LOW_WATER_TANK:   { icon: '🛢️', label: 'Water Tank',  system: 'water' },
  LOW_WATER_TROUGH: { icon: '🪣', label: 'Water Trough',system: 'water' },
  WATER_LOW:        { icon: '💧', label: 'Water Low',  system: 'water' },
  WATER_OK:         { icon: '💧', label: 'Water OK',   system: 'water' },
  PUMP_ON:          { icon: '💨', label: 'Pump',       system: 'water' },
  PUMP_BLOCK:       { icon: '💨', label: 'Pump Block', system: 'water' },
  LOW_FOOD:         { icon: '🌾', label: 'Food',        system: 'food' },
  FOOD_LOW:         { icon: '🌾', label: 'Food Low',   system: 'food' },
  FOOD_OK:          { icon: '🌾', label: 'Food OK',    system: 'food' },
  AUGER_ON:         { icon: '🌾', label: 'Auger',      system: 'food' },
  MODE_CHANGE:      { icon: '⚙️', label: 'Mode Change', system: 'modes' },
  PUMP_BLOCKAGE:    { icon: '💨', label: 'Pump',        system: 'water' },
  HIGH_HUMIDITY:    { icon: '💧', label: 'Humidity',    system: 'climate' },
  HUM_W:            { icon: '💧', label: 'Humidity',    system: 'climate' },
  HUM_C:            { icon: '💧', label: 'Humidity',    system: 'climate' },
};

function getMeta(type) {
  return TYPE_META[type] || { icon: '🔔', label: type, system: 'all' };
}

function timeAgo(ts, lang) {
  if (!ts) return '';
  const diff = Math.floor((Date.now() - new Date(ts).getTime()) / 1000);
  const ar = lang === 'ar';
  if (diff < 60)  return ar ? `منذ ${diff} ثانية`  : `${diff}s ago`;
  if (diff < 3600) {
    const m = Math.floor(diff / 60);
    return ar ? `منذ ${m} دقيقة` : `${m}m ago`;
  }
  if (diff < 86400) {
    const h = Math.floor(diff / 3600);
    return ar ? `منذ ${h} ساعة` : `${h}h ago`;
  }
  const d = Math.floor(diff / 86400);
  return ar ? `منذ ${d} يوم` : `${d}d ago`;
}

const FILTERS = [
  { id: 'all',      label: { ar: 'الكل', en: 'All' },           icon: '🔔' },
  { id: 'unread',   label: { ar: 'غير مقروء', en: 'Unread' },   icon: '🔴' },
  { id: 'critical', label: { ar: 'حرجة', en: 'Critical' },       icon: '🚨' },
  { id: 'warning',  label: { ar: 'تحذير', en: 'Warning' },       icon: '⚠️' },
  { id: 'info',     label: { ar: 'معلومة', en: 'Info' },         icon: 'ℹ️' },
  { id: 'climate',  label: { ar: 'المناخ', en: 'Climate' },      icon: '🌡️' },
  { id: 'water',    label: { ar: 'الماء', en: 'Water' },         icon: '💧' },
  { id: 'fire',     label: { ar: 'الحريق', en: 'Fire' },         icon: '🔥' },
  { id: 'food',     label: { ar: 'الغذاء', en: 'Food' },         icon: '🌾' },
  { id: 'modes',    label: { ar: 'الأوضاع', en: 'Modes' },       icon: '⚙️' },
];

const SYSTEM_TYPES = {
  climate: ['HIGH_TEMP', 'HIGH_HUMIDITY', 'TEMP_C', 'TEMP_W', 'HUM_W', 'HUM_C', 'CO2_C', 'CO2_W'],
  water:   ['LOW_WATER_TANK', 'LOW_WATER_TROUGH', 'PUMP_BLOCKAGE', 'WATER_LOW', 'WATER_OK', 'PUMP_ON', 'PUMP_BLOCK'],
  fire:    ['FIRE', 'GAS', 'FLAME', 'ALARM'],
  food:    ['LOW_FOOD', 'FOOD_LOW', 'FOOD_OK', 'AUGER_ON'],
  modes:   ['MODE_CHANGE'],
};

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64  = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map(c => c.charCodeAt(0)));
}

export default function NotificationsPage() {
  const { notifications, unreadCount, markAllRead, markOneRead, deleteNotif, deleteReadNotifs, deleteAllNotifs } = useFarm();
  const { user, token } = useAuth();
  const { lang } = useLanguage();
  const [filter, setFilter] = useState('all');
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushError, setPushError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [confirmClearRead, setConfirmClearRead] = useState(false);
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  const isAdmin = user?.role === 'admin';
  const isAr = lang === 'ar';

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'granted') {
      setPushEnabled(true);
    }
  }, []);

  const requestPush = async () => {
    setPushError('');
    console.log('1. Checking browser support...');
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      const msg = isAr ? 'المتصفح لا يدعم الإشعارات' : 'Push notifications not supported in this browser.';
      setPushError(msg);
      return;
    }

    try {
      console.log('2. Requesting permission...');
      const permission = await Notification.requestPermission();
      console.log('3. Permission result:', permission);
      if (permission !== 'granted') {
        const msg = isAr ? 'تم رفض إذن الإشعارات' : 'Notification permission was denied.';
        setPushError(msg);
        return;
      }

      console.log('4. Registering service worker...');
      await navigator.serviceWorker.register('/sw.js');
      const reg = await navigator.serviceWorker.ready;
      console.log('5. Service worker ready:', reg);

      console.log('6. Fetching VAPID public key...');
      const keyRes = await fetch('/api/push/vapid-public-key', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const keyData = await keyRes.json();
      const vapidKey = keyData?.data?.key || keyData?.key;
      console.log('7. VAPID key received:', vapidKey ? 'yes' : 'no');

      if (!vapidKey) {
        setPushEnabled(true);
        const msg = isAr ? '✅ إذن ممنوح (مفتاح VAPID غير مهيأ على الخادم)' : '✅ Permission granted (VAPID key not configured on server)';
        setPushError(msg);
        return;
      }

      console.log('8. Subscribing to push manager...');
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });
      console.log('9. Subscription created:', sub.endpoint);

      console.log('10. Sending subscription to server...');
      const res = await fetch('/api/push/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(sub.toJSON()),
      });
      const d = await res.json();
      console.log('11. Server response:', d);

      if (d.success) {
        setPushEnabled(true);
        console.log('12. Push subscription successful!');
      } else {
        setPushError(d.error || 'Failed to save subscription');
      }
    } catch (e) {
      console.error('Push subscription error:', e);
      setPushError(isAr ? `خطأ: ${e.message}` : `Error: ${e.message}`);
    }
  };

  const filtered = notifications.filter(n => {
    if (filter === 'all')      return true;
    if (filter === 'unread')   return !n.read;
    if (filter === 'critical') return n.severity === 'critical';
    if (filter === 'warning')  return n.severity === 'warning';
    if (filter === 'info')     return n.severity === 'info';
    if (SYSTEM_TYPES[filter])  return SYSTEM_TYPES[filter].includes(n.type);
    return true;
  });

  const hasRead = notifications.some(n => n.read);

  const title = isAr ? 'الإشعارات' : 'Notifications';
  const markAllLabel = isAr ? 'تحديد الكل كمقروء' : 'Mark All Read';
  const noNotifLabel = isAr ? 'لا توجد إشعارات' : 'No notifications';

  return (
    <div className="notifications-page fade-in">
      <div className="notif-header">
        <h1 className="page-title">
          🔔 {title}
          {unreadCount > 0 && <span className="notif-title-badge">{unreadCount}</span>}
        </h1>
        <div className="notif-header-actions">
          {!pushEnabled && (
            <button className="btn-secondary push-btn" onClick={requestPush}>
              🔔 {isAr ? 'تفعيل الإشعارات' : 'Enable Push'}
            </button>
          )}
          {pushEnabled && <span className="push-active">✅ Push {isAr ? 'مفعّل' : 'enabled'}</span>}
          {pushError && <span className="push-error" style={{ color: pushError.startsWith('✅') ? 'var(--success)' : 'var(--danger)', fontSize: '0.85rem' }}>{pushError}</span>}
          {unreadCount > 0 && (
            <button className="btn-secondary" onClick={markAllRead}>{markAllLabel}</button>
          )}
          {hasRead && (
            confirmClearRead ? (
              <span className="confirm-inline">
                {isAr ? 'تأكيد الحذف؟' : 'Confirm delete?'}
                <button className="confirm-yes" onClick={() => { deleteReadNotifs(); setConfirmClearRead(false); }}>✓</button>
                <button className="confirm-no"  onClick={() => setConfirmClearRead(false)}>✕</button>
              </span>
            ) : (
              <button className="btn-danger-outline" onClick={() => setConfirmClearRead(true)}>
                🗑 {isAr ? 'حذف المقروءة' : 'Delete Read'}
              </button>
            )
          )}
          {isAdmin && notifications.length > 0 && (
            confirmClearAll ? (
              <span className="confirm-inline">
                {isAr ? 'تأكيد الحذف؟' : 'Confirm delete all?'}
                <button className="confirm-yes" onClick={() => { deleteAllNotifs(); setConfirmClearAll(false); }}>✓</button>
                <button className="confirm-no"  onClick={() => setConfirmClearAll(false)}>✕</button>
              </span>
            ) : (
              <button className="btn-danger" onClick={() => setConfirmClearAll(true)}>
                🗑 {isAr ? 'حذف الكل' : 'Delete All'}
              </button>
            )
          )}
        </div>
      </div>

      <div className="notif-filters">
        {FILTERS.map(f => (
          <button
            key={f.id}
            className={`filter-btn ${filter === f.id ? 'active' : ''}`}
            onClick={() => setFilter(f.id)}
          >
            {f.icon} {f.label[lang] || f.label.en}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="no-notif">
          <span className="no-notif-icon">🔕</span>
          <p>{noNotifLabel}</p>
        </div>
      ) : (
        <div className="notif-list">
          {filtered.map((n, i) => {
            const meta = getMeta(n.type);
            const sevClass = n.severity === 'critical' ? 'sev-critical'
                           : n.severity === 'warning'  ? 'sev-warning'
                           : 'sev-info';
            const isPendingDelete = confirmDeleteId === n._id;
            return (
              <div
                key={n._id || i}
                className={`notif-item ${sevClass} ${n.read ? 'read' : 'unread'}`}
                style={{ animationDelay: `${i * 0.03}s` }}
              >
                <div className={`notif-border-bar ${sevClass}`} />
                <div className="notif-icon-cell">{meta.icon}</div>
                <div className="notif-content">
                  <div className="notif-title-row">
                    <span className="notif-title">{n.title || meta.label}</span>
                    <span className={`severity-badge ${sevClass}`}>{n.severity}</span>
                  </div>
                  <div className="notif-message">{n.message}</div>
                  {n.value != null && (
                    <div className="notif-value">
                      📊 {isAr ? 'القيمة' : 'Value'}: <strong>{n.value}</strong>
                    </div>
                  )}
                  <div className="notif-meta-row">
                    <span className="notif-time">🕐 {timeAgo(n.timestamp, lang)}</span>
                    {n.farm_id && (
                      <span className="notif-farm">🏠 {n.farm_id}</span>
                    )}
                  </div>
                </div>
                <div className="notif-actions">
                  {!n.read && n._id && (
                    <button
                      className="mark-read-btn"
                      onClick={() => markOneRead(n._id)}
                      title={isAr ? 'تحديد كمقروء' : 'Mark as read'}
                    >
                      ✓
                    </button>
                  )}
                  {n.read && <div className="read-check">✓</div>}
                  {n._id && (
                    isPendingDelete ? (
                      <span className="confirm-inline compact">
                        <button className="confirm-yes" onClick={() => { deleteNotif(n._id); setConfirmDeleteId(null); }}>✓</button>
                        <button className="confirm-no"  onClick={() => setConfirmDeleteId(null)}>✕</button>
                      </span>
                    ) : (
                      <button
                        className="delete-btn"
                        onClick={() => setConfirmDeleteId(n._id)}
                        title={isAr ? 'حذف' : 'Delete'}
                      >
                        🗑
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
