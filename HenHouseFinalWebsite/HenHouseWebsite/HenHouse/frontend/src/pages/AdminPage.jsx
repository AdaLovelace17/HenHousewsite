import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import './AdminPage.css';

function timeAgo(ts, lang) {
  if (!ts) return lang === 'ar' ? 'غير معروف' : 'Unknown';
  const diff = Math.floor((Date.now() - new Date(ts).getTime()) / 1000);
  const ar = lang === 'ar';
  if (diff < 60)   return ar ? `منذ ${diff} ثانية`  : `${diff}s ago`;
  if (diff < 3600) { const m = Math.floor(diff / 60);  return ar ? `منذ ${m} دقيقة`  : `${m}m ago`; }
  if (diff < 86400){ const h = Math.floor(diff / 3600); return ar ? `منذ ${h} ساعة`  : `${h}h ago`; }
  const d = Math.floor(diff / 86400);
  return ar ? `منذ ${d} يوم` : `${d}d ago`;
}

const EMPTY_FORM = { farm_name: '', farm_id: '', email: '', password: '', phone: '', whatsapp: '' };

export default function AdminPage() {
  const { token } = useAuth();
  const { t, lang } = useLanguage();
  const isAr = lang === 'ar';

  const [farms, setFarms]       = useState([]);
  const [loading, setLoading]   = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm]         = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [formSuccess, setFormSuccess] = useState('');

  const loadFarms = () => {
    setLoading(true);
    fetch('/api/admin/farms', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(d => {
        setFarms(d.data || []);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  };

  useEffect(() => { loadFarms(); }, [token]);

  const handleFormChange = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const submitNewFarm = async e => {
    e.preventDefault();
    setFormError('');
    if (!form.email || !form.password || !form.farm_id) {
      setFormError(isAr ? 'البريد وكلمة المرور ومعرف المزرعة مطلوبة' : 'Email, password, and Farm ID are required');
      return;
    }
    setFormLoading(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(form),
      });
      const d = await res.json();
      if (d.success) {
        setFormSuccess(isAr ? '✅ تم إنشاء المزرعة بنجاح' : '✅ Farm created successfully');
        setForm(EMPTY_FORM);
        setTimeout(() => {
          setFormSuccess('');
          setShowModal(false);
          loadFarms();
        }, 1500);
      } else {
        setFormError(d.error || 'Failed to create farm');
      }
    } catch {
      setFormError(isAr ? 'خطأ في الشبكة' : 'Network error');
    }
    setFormLoading(false);
  };

  const onlineFarms  = farms.filter(f => f.online);
  const offlineFarms = farms.filter(f => !f.online);
  const totalAlerts  = farms.reduce((s, f) => s + (f.alert_count || 0), 0);

  return (
    <div className="admin-page fade-in">
      <h1 className="page-title">👑 {t('admin')}</h1>

      <div className="admin-stats-row">
        <div className="admin-stat-card">
          <div className="admin-stat-value">{farms.length}</div>
          <div className="admin-stat-label">{isAr ? 'إجمالي المزارع' : 'Total Farms'}</div>
        </div>
        <div className="admin-stat-card online">
          <div className="admin-stat-value">{onlineFarms.length}</div>
          <div className="admin-stat-label">{t('online')}</div>
        </div>
        <div className="admin-stat-card offline">
          <div className="admin-stat-value">{offlineFarms.length}</div>
          <div className="admin-stat-label">{t('offline')}</div>
        </div>
        <div className="admin-stat-card alerts">
          <div className="admin-stat-value">{totalAlerts}</div>
          <div className="admin-stat-label">{isAr ? 'تنبيهات نشطة' : 'Active Alerts'}</div>
        </div>
      </div>

      <div className="admin-section card">
        <div className="admin-section-header">
          <h2 className="section-heading">{t('allFarms')}</h2>
          <button className="btn-primary" onClick={() => { setShowModal(true); setFormError(''); setFormSuccess(''); }}>
            ＋ {isAr ? 'إضافة مزرعة جديدة' : 'Add New Farm'}
          </button>
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '30px' }}>
            <div className="loading-spinner" />
          </div>
        ) : farms.length === 0 ? (
          <div className="no-farms-state">
            <div style={{ fontSize: '3rem' }}>🏚️</div>
            <p>{isAr ? 'لا توجد مزارع مسجلة' : 'No farms registered yet'}</p>
            <button className="btn-primary" onClick={() => setShowModal(true)}>
              ＋ {isAr ? 'إضافة أول مزرعة' : 'Add First Farm'}
            </button>
          </div>
        ) : (
          <div className="farms-grid">
            {farms.map((farm, i) => (
              <div key={i} className={`farm-card ${farm.online ? 'farm-online' : 'farm-offline'}`}>
                <div className="farm-card-header">
                  <div className="farm-card-name">{farm.farm_name || farm.farm_id}</div>
                  <span className={`farm-badge ${farm.online ? 'badge-online' : 'badge-offline'}`}>
                    {farm.online ? (isAr ? '● متصل' : '● Online') : (isAr ? '● غير متصل' : '● Offline')}
                  </span>
                </div>
                <div className="farm-card-body">
                  <div className="farm-card-row">
                    <span>📧</span><span>{farm.email}</span>
                  </div>
                  <div className="farm-card-row">
                    <span>🆔</span><span style={{ fontFamily: 'monospace', opacity: 0.7 }}>{farm.farm_id}</span>
                  </div>
                  {farm.temp != null && (
                    <div className="farm-card-row">
                      <span>🌡️</span><span>{farm.temp}°C</span>
                      {farm.hum != null && <span style={{ marginLeft: 12 }}>💧 {farm.hum}%</span>}
                    </div>
                  )}
                  <div className="farm-card-row">
                    <span>🕐</span>
                    <span>{farm.last_seen ? timeAgo(farm.last_seen, lang) : (isAr ? 'لا بيانات' : 'No data')}</span>
                  </div>
                  {farm.alert_count > 0 && (
                    <div className="farm-card-alerts">
                      🚨 {farm.alert_count} {isAr ? 'تنبيه نشط' : 'active alert(s)'}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal-box">
            <div className="modal-header">
              <h2>{isAr ? 'إضافة مزرعة جديدة' : 'Add New Farm'}</h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={submitNewFarm} className="modal-form">
              <div className="modal-field">
                <label>{isAr ? 'اسم المزرعة' : 'Farm Name'}</label>
                <input name="farm_name" value={form.farm_name} onChange={handleFormChange} placeholder={isAr ? 'مزرعة الدجاج الذهبي' : 'Golden Chicken Farm'} />
              </div>
              <div className="modal-field">
                <label>{isAr ? 'معرف المزرعة / الجهاز *' : 'Farm ID / Device ID *'}</label>
                <input name="farm_id" value={form.farm_id} onChange={handleFormChange} placeholder="henhouse_2" required />
              </div>
              <div className="modal-field">
                <label>{isAr ? 'البريد الإلكتروني *' : 'Client Email *'}</label>
                <input name="email" type="email" value={form.email} onChange={handleFormChange} placeholder="client@example.com" required />
              </div>
              <div className="modal-field">
                <label>{isAr ? 'كلمة المرور *' : 'Password *'}</label>
                <input name="password" type="password" value={form.password} onChange={handleFormChange} placeholder={isAr ? '6 أحرف على الأقل' : 'Min 6 characters'} required />
              </div>
              <div className="modal-field">
                <label>{isAr ? 'رقم الهاتف (SMS)' : 'Phone (SMS)'}</label>
                <input name="phone" value={form.phone} onChange={handleFormChange} placeholder="+213..." />
              </div>
              <div className="modal-field">
                <label>WhatsApp</label>
                <input name="whatsapp" value={form.whatsapp} onChange={handleFormChange} placeholder="+213..." />
              </div>
              {formError   && <div className="form-error">{formError}</div>}
              {formSuccess && <div className="form-success">{formSuccess}</div>}
              <div className="modal-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowModal(false)}>
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button type="submit" className="btn-primary" disabled={formLoading}>
                  {formLoading ? '...' : (isAr ? 'إنشاء المزرعة' : 'Create Farm')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
