import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import './SettingsPage.css';

function Toast({ msg, type }) {
  if (!msg) return null;
  return <div className={`toast toast-${type}`}>{msg}</div>;
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64  = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map(c => c.charCodeAt(0)));
}

export default function SettingsPage() {
  const { user, token, login } = useAuth();
  const { t, lang, toggleLang } = useLanguage();

  const [phone,    setPhone]    = useState(user?.phone    || '');
  const [whatsapp, setWhatsapp] = useState(user?.whatsapp || '');
  const [toast,    setToast]    = useState({ msg: '', type: 'ok' });

  const [pushEnabled,  setPushEnabled]  = useState('Notification' in window && Notification.permission === 'granted');
  const [pushLoading,  setPushLoading]  = useState(false);
  const [testLoading,  setTestLoading]  = useState(false);

  // Farm name
  const [farmName,    setFarmName]    = useState(user?.farm_name || '');
  const [farmLoading, setFarmLoading] = useState(false);

  // Change email state
  const [newEmail,      setNewEmail]      = useState('');
  const [emailPassword, setEmailPassword] = useState('');
  const [emailLoading,  setEmailLoading]  = useState(false);

  // Change password state
  const [currentPw, setCurrentPw] = useState('');
  const [newPw,     setNewPw]     = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [pwLoading, setPwLoading] = useState(false);

  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };

  const showToast = (msg, type = 'ok') => {
    setToast({ msg, type });
    setTimeout(() => setToast({ msg: '', type: 'ok' }), 4000);
  };

  const saveContact = async () => {
    try {
      const res = await fetch('/api/settings', {
        method: 'POST', headers,
        body: JSON.stringify({ phone, whatsapp }),
      });
      const d = await res.json();
      if (d.success) showToast('✅ ' + t('saveSettings'));
      else           showToast('❌ ' + d.error, 'error');
    } catch { showToast('❌ Network error', 'error'); }
  };

  const saveFarmName = async (e) => {
    e.preventDefault();
    if (!farmName.trim()) return;
    setFarmLoading(true);
    try {
      const res = await fetch('/api/auth/preferences', {
        method: 'PUT', headers,
        body: JSON.stringify({ farm_name: farmName.trim() }),
      });
      const d = await res.json();
      if (d.success) {
        const updatedUser = { ...user, farm_name: farmName.trim() };
        const storedToken = localStorage.getItem('token') || token;
        login(updatedUser, storedToken);
        showToast(lang === 'ar' ? '✅ تم حفظ اسم المزرعة' : '✅ Farm name saved');
      } else {
        showToast('❌ ' + (d.error || 'Failed to save'), 'error');
      }
    } catch { showToast('❌ Network error', 'error'); }
    finally { setFarmLoading(false); }
  };

  const changeEmail = async (e) => {
    e.preventDefault();
    if (!newEmail || !emailPassword) return;
    setEmailLoading(true);
    try {
      const res = await fetch('/api/auth/change-email', {
        method: 'PUT', headers,
        body: JSON.stringify({ new_email: newEmail, password: emailPassword }),
      });
      const d = await res.json();
      if (d.success) {
        const updatedUser = { ...user, email: d.data.new_email };
        login(updatedUser, d.data.token);
        showToast('✅ Email updated successfully');
        setNewEmail(''); setEmailPassword('');
      } else {
        showToast('❌ ' + d.error, 'error');
      }
    } catch { showToast('❌ Network error', 'error'); }
    finally { setEmailLoading(false); }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    if (newPw !== confirmPw) { showToast('❌ Passwords do not match', 'error'); return; }
    if (newPw.length < 6)   { showToast('❌ Password must be at least 6 characters', 'error'); return; }
    setPwLoading(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'PUT', headers,
        body: JSON.stringify({ current_password: currentPw, new_password: newPw }),
      });
      const d = await res.json();
      if (d.success) {
        showToast('✅ Password updated successfully');
        setCurrentPw(''); setNewPw(''); setConfirmPw('');
      } else {
        showToast('❌ ' + d.error, 'error');
      }
    } catch { showToast('❌ Network error', 'error'); }
    finally { setPwLoading(false); }
  };

  const saveLang = (nextLang) => {
    toggleLang();
    try {
      fetch('/api/auth/preferences', {
        method: 'PUT', headers,
        body: JSON.stringify({ language: nextLang }),
      });
    } catch {}
  };

  const enablePush = async () => {
    setPushLoading(true);
    console.log('1. Checking browser support...');
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      showToast(isAr ? '❌ المتصفح لا يدعم الإشعارات' : '❌ Push not supported in this browser', 'error');
      setPushLoading(false);
      return;
    }
    try {
      console.log('2. Requesting permission...');
      const permission = await Notification.requestPermission();
      console.log('3. Permission:', permission);
      if (permission !== 'granted') {
        showToast(isAr ? '❌ تم رفض إذن الإشعارات' : '❌ Notification permission denied', 'error');
        setPushLoading(false);
        return;
      }
      console.log('4. Registering service worker...');
      await navigator.serviceWorker.register('/sw.js');
      const reg = await navigator.serviceWorker.ready;
      console.log('5. Fetching VAPID key...');
      const keyRes  = await fetch('/api/push/vapid-public-key', { headers });
      const keyData = await keyRes.json();
      const vapidKey = keyData?.data?.key || keyData?.key;
      console.log('6. VAPID key:', vapidKey ? 'received' : 'missing');
      if (!vapidKey) {
        setPushEnabled(true);
        showToast(isAr ? '✅ إذن ممنوح (مفتاح VAPID غير مهيأ)' : '✅ Permission granted (VAPID not configured)');
        setPushLoading(false);
        return;
      }
      console.log('7. Subscribing...');
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });
      console.log('8. Sending to server...');
      const res = await fetch('/api/push/subscribe', {
        method: 'POST', headers: { ...headers },
        body: JSON.stringify(sub.toJSON()),
      });
      const d = await res.json();
      console.log('9. Server response:', d);
      if (d.success) {
        setPushEnabled(true);
        showToast(isAr ? '✅ تم تفعيل الإشعارات بنجاح' : '✅ Push notifications enabled!');
      } else {
        showToast('❌ ' + (d.error || 'Failed'), 'error');
      }
    } catch (e) {
      console.error('Push enable error:', e);
      showToast(`❌ ${e.message}`, 'error');
    }
    setPushLoading(false);
  };

  const sendTestPush = async () => {
    setTestLoading(true);
    try {
      const res = await fetch('/api/push/test', { method: 'POST', headers });
      const d   = await res.json();
      if (d.success) showToast(isAr ? '✅ تم إرسال إشعار تجريبي' : '✅ Test notification sent!');
      else           showToast('❌ ' + d.error, 'error');
    } catch {
      showToast(isAr ? '❌ خطأ في الشبكة' : '❌ Network error', 'error');
    }
    setTestLoading(false);
  };

  const isAr = lang === 'ar';

  return (
    <div className="settings-page fade-in">
      <h1 className="page-title">⚙️ {t('settings')}</h1>
      <Toast msg={toast.msg} type={toast.type} />

      <div className="settings-sections">

        {/* Profile info */}
        <div className="settings-section card">
          <h2 className="section-heading">{user?.role === 'admin' ? '🛡️' : '👤'} {t('profile')}</h2>
          <div className="setting-row">
            <span className="setting-label">{t('email')}</span>
            <span className="setting-value">{user?.email}</span>
          </div>
          <div className="setting-row">
            <span className="setting-label">Role</span>
            <span className={`role-badge ${user?.role}`}>{user?.role}</span>
          </div>
          {user?.farm_id && (
            <div className="setting-row">
              <span className="setting-label">Farm ID</span>
              <span className="setting-value" style={{ fontFamily: 'monospace', opacity: 0.7 }}>{user.farm_id}</span>
            </div>
          )}
        </div>

        {/* Farm Name */}
        <div className="settings-section card">
          <h2 className="section-heading">🏠 {isAr ? 'اسم المزرعة' : 'Farm Name'}</h2>
          <form onSubmit={saveFarmName} className="change-form">
            <div className="setting-input-row">
              <label>{isAr ? 'اسم المزرعة الحالي' : 'Current farm name'}</label>
              <input
                type="text"
                value={farmName}
                onChange={e => setFarmName(e.target.value)}
                placeholder={isAr ? 'مزرعة الدجاج الذهبي' : 'Golden Chicken Farm'}
                maxLength={60}
                required
              />
            </div>
            <button type="submit" className="btn-primary save-btn" disabled={farmLoading || !farmName.trim()}>
              {farmLoading ? '...' : (isAr ? 'حفظ الاسم' : 'Save Farm Name')}
            </button>
          </form>
        </div>

        {/* Language */}
        <div className="settings-section card">
          <h2 className="section-heading">🌐 {t('language')}</h2>
          <div className="setting-row">
            <span className="setting-label">{t('language')}</span>
            <div className="lang-btn-group">
              <button
                className={`lang-opt-btn ${lang === 'ar' ? 'active' : ''}`}
                onClick={() => lang !== 'ar' && saveLang('ar')}
              >{t('arabic')}</button>
              <button
                className={`lang-opt-btn ${lang === 'en' ? 'active' : ''}`}
                onClick={() => lang !== 'en' && saveLang('en')}
              >{t('english')}</button>
            </div>
          </div>
        </div>

        {/* Push Notifications */}
        <div className="settings-section card">
          <h2 className="section-heading">🔔 {isAr ? 'الإشعارات الفورية' : 'Push Notifications'}</h2>
          <div className="setting-row" style={{ marginBottom: 12 }}>
            <span className="setting-label">{isAr ? 'الحالة' : 'Status'}</span>
            <span style={{ color: pushEnabled ? 'var(--success)' : 'var(--text-muted)', fontWeight: 600 }}>
              {pushEnabled ? (isAr ? '✅ مفعّل' : '✅ Enabled') : (isAr ? '⭕ غير مفعّل' : '⭕ Not enabled')}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {!pushEnabled && (
              <button className="btn-primary" onClick={enablePush} disabled={pushLoading}>
                {pushLoading ? '...' : (isAr ? '🔔 تفعيل الإشعارات' : '🔔 Enable Push Notifications')}
              </button>
            )}
            {pushEnabled && (
              <button className="btn-secondary" onClick={sendTestPush} disabled={testLoading}>
                {testLoading ? '...' : (isAr ? '📨 إرسال إشعار تجريبي' : '📨 Send Test Notification')}
              </button>
            )}
          </div>
        </div>

        {/* Contact / Notifications */}
        <div className="settings-section card">
          <h2 className="section-heading">📱 {isAr ? 'إشعارات SMS / واتساب' : 'SMS / WhatsApp Alerts'}</h2>
          <div className="setting-input-row">
            <label>{t('phone')} (SMS)</label>
            <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+213..." />
          </div>
          <div className="setting-input-row">
            <label>{t('whatsapp')}</label>
            <input value={whatsapp} onChange={e => setWhatsapp(e.target.value)} placeholder="+213..." />
          </div>
          <button className="btn-primary save-btn" onClick={saveContact}>{t('saveSettings')}</button>
        </div>

        {/* Change Email */}
        <div className="settings-section card">
          <h2 className="section-heading">📧 {isAr ? 'تغيير البريد الإلكتروني' : 'Change Email'}</h2>
          <form onSubmit={changeEmail} className="change-form">
            <div className="setting-input-row">
              <label>{isAr ? 'البريد الجديد' : 'New Email Address'}</label>
              <input
                type="email"
                value={newEmail}
                onChange={e => setNewEmail(e.target.value)}
                placeholder="new@email.com"
                required
              />
            </div>
            <div className="setting-input-row">
              <label>{isAr ? 'كلمة المرور الحالية' : 'Confirm Password'}</label>
              <input
                type="password"
                value={emailPassword}
                onChange={e => setEmailPassword(e.target.value)}
                placeholder={isAr ? 'كلمة المرور الحالية' : 'Your current password'}
                required
              />
            </div>
            <button type="submit" className="btn-primary save-btn" disabled={emailLoading}>
              {emailLoading ? '...' : (isAr ? 'تحديث البريد' : 'Update Email')}
            </button>
          </form>
        </div>

        {/* Change Password */}
        <div className="settings-section card">
          <h2 className="section-heading">🔑 {isAr ? 'تغيير كلمة المرور' : 'Change Password'}</h2>
          <form onSubmit={changePassword} className="change-form">
            <div className="setting-input-row">
              <label>{isAr ? 'كلمة المرور الحالية' : 'Current Password'}</label>
              <input
                type="password"
                value={currentPw}
                onChange={e => setCurrentPw(e.target.value)}
                placeholder={isAr ? 'كلمة المرور الحالية' : 'Current password'}
                required
              />
            </div>
            <div className="setting-input-row">
              <label>{isAr ? 'كلمة المرور الجديدة' : 'New Password'}</label>
              <input
                type="password"
                value={newPw}
                onChange={e => setNewPw(e.target.value)}
                placeholder={isAr ? '6 أحرف على الأقل' : 'Min 6 characters'}
                required
              />
            </div>
            <div className="setting-input-row">
              <label>{isAr ? 'تأكيد كلمة المرور' : 'Confirm New Password'}</label>
              <input
                type="password"
                value={confirmPw}
                onChange={e => setConfirmPw(e.target.value)}
                placeholder={isAr ? 'أعد كلمة المرور الجديدة' : 'Repeat new password'}
                required
              />
            </div>
            <button type="submit" className="btn-primary save-btn" disabled={pwLoading}>
              {pwLoading ? '...' : (isAr ? 'تحديث كلمة المرور' : 'Update Password')}
            </button>
          </form>
        </div>

      </div>
    </div>
  );
}
