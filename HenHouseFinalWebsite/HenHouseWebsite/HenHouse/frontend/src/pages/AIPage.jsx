import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useFarm } from '../context/FarmContext';
import { useLanguage } from '../context/LanguageContext';
import './AIPage.css';

function StatCard({ icon, label, value, sub }) {
  return (
    <div className="ai-stat-card card">
      <div className="ai-stat-icon">{icon}</div>
      <div className="ai-stat-body">
        <div className="ai-stat-label">{label}</div>
        <div className="ai-stat-value">{value ?? '--'}</div>
        {sub && <div className="ai-stat-sub">{sub}</div>}
      </div>
    </div>
  );
}

function ComingSoonFeature({ icon, title, desc }) {
  return (
    <div className="coming-soon-feature">
      <span className="csf-icon">{icon}</span>
      <div>
        <div className="csf-title">{title}</div>
        <div className="csf-desc">{desc}</div>
      </div>
      <span className="csf-badge">قريباً</span>
    </div>
  );
}

export default function AIPage() {
  const { token } = useAuth();
  const { sensorData, historyData } = useFarm();
  const { lang } = useLanguage();
  const isAr = lang === 'ar';

  const [dailyStats, setDailyStats] = useState([]);
  const [statsLoading, setStatsLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    fetch('/api/sensors/daily-stats?days=30', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(d => { if (d.success && d.data) setDailyStats(d.data); })
      .catch(() => {})
      .finally(() => setStatsLoading(false));
  }, [token]);

  // Compute analytics from available data
  const s = sensorData;
  const avgTemp = dailyStats.length
    ? (dailyStats.reduce((a, d) => a + (d.avg_temp || 0), 0) / dailyStats.length).toFixed(1)
    : historyData.length
    ? (historyData.reduce((a, d) => a + (d.temp || 0), 0) / historyData.length).toFixed(1)
    : null;

  const avgHum = dailyStats.length
    ? (dailyStats.reduce((a, d) => a + (d.avg_hum || 0), 0) / dailyStats.length).toFixed(1)
    : historyData.length
    ? (historyData.reduce((a, d) => a + (d.hum || 0), 0) / historyData.length).toFixed(1)
    : null;

  const pumpActiveDays = dailyStats.filter(d => (d.pump_on || 0) > 0).length;
  const augerActiveDays = dailyStats.filter(d => (d.auger_on || 0) > 0).length;
  const totalReadings = dailyStats.reduce((a, d) => a + (d.count || 0), 0);
  const daysCovered = dailyStats.length;
  const uptimePct = daysCovered > 0
    ? Math.round((daysCovered / 30) * 100)
    : null;

  const tempStatus = s.temp != null
    ? s.temp >= 35 ? 'حرجة 🔥' : s.temp >= 30 ? 'مرتفعة ⚠️' : 'طبيعية ✅'
    : '--';

  const comingSoon = [
    {
      icon: '🌡️',
      title: isAr ? 'التنبؤ بالحرارة' : 'Temperature Prediction',
      desc: isAr ? 'توقع ارتفاع الحرارة قبل ساعة' : 'Predict dangerous spikes 1 hour ahead',
    },
    {
      icon: '💧',
      title: isAr ? 'توقع استهلاك المياه' : 'Water Consumption Forecast',
      desc: isAr ? 'أنماط يومية وأسبوعية' : 'Daily and weekly consumption patterns',
    },
    {
      icon: '🌾',
      title: isAr ? 'تحسين التغذية' : 'Food Optimization',
      desc: isAr ? 'توصيات كمية الغذاء المثلى' : 'Optimal feeding quantity recommendations',
    },
    {
      icon: '🐔',
      title: isAr ? 'صحة القطيع' : 'Flock Health Score',
      desc: isAr ? 'تقييم الصحة من البيئة' : 'Health scoring based on environment data',
    },
    {
      icon: '⚡',
      title: isAr ? 'تحسين الطاقة' : 'Energy Optimization',
      desc: isAr ? 'توصيات توفير الكهرباء' : 'Smart energy usage recommendations',
    },
  ];

  return (
    <div className="ai-page fade-in">
      <h1 className="page-title">
        📊 {isAr ? 'الذكاء الاصطناعي والتحليلات' : 'AI & Analytics'}
      </h1>

      {/* Live Analytics */}
      <section className="ai-section">
        <h2 className="ai-section-title">
          📈 {isAr ? 'إحصائيات فورية' : 'Live Statistics'}
        </h2>
        <div className="ai-stats-grid">
          <StatCard
            icon="🌡️"
            label={isAr ? 'متوسط الحرارة (30 يوم)' : 'Avg Temp (30 days)'}
            value={avgTemp != null ? `${avgTemp}°C` : '--'}
            sub={isAr ? `الآن: ${s.temp ?? '--'}°C` : `Now: ${s.temp ?? '--'}°C`}
          />
          <StatCard
            icon="💧"
            label={isAr ? 'متوسط الرطوبة (30 يوم)' : 'Avg Humidity (30 days)'}
            value={avgHum != null ? `${avgHum}%` : '--'}
            sub={isAr ? `الآن: ${s.hum ?? '--'}%` : `Now: ${s.hum ?? '--'}%`}
          />
          <StatCard
            icon="🛢️"
            label={isAr ? 'مستوى خزان المياه' : 'Water Tank Level'}
            value={s.tank_pct != null ? `${s.tank_pct}%` : '--'}
            sub={(s.tank_pct ?? 100) < 20 ? (isAr ? '⚠️ منخفض' : '⚠️ Low') : (isAr ? '✅ طبيعي' : '✅ Normal')}
          />
          <StatCard
            icon="🌾"
            label={isAr ? 'مستوى العلف' : 'Food Level'}
            value={s.food_pct != null ? `${s.food_pct}%` : '--'}
            sub={(s.food_pct ?? 100) < 25 ? (isAr ? '⚠️ منخفض' : '⚠️ Low') : (isAr ? '✅ طبيعي' : '✅ Normal')}
          />
          <StatCard
            icon="📡"
            label={isAr ? 'وقت التشغيل (30 يوم)' : 'System Uptime (30 days)'}
            value={uptimePct != null ? `${uptimePct}%` : '--'}
            sub={isAr ? `${totalReadings} قراءة` : `${totalReadings} readings`}
          />
          <StatCard
            icon="🌡️"
            label={isAr ? 'حالة الحرارة' : 'Temp Status'}
            value={isAr ? tempStatus : (
              s.temp >= 35 ? 'Critical 🔥' :
              s.temp >= 30 ? 'High ⚠️' : 'Normal ✅'
            )}
            sub={isAr ? `نطاق: 28–38°C` : 'Target: 28–35°C'}
          />
        </div>
      </section>

      {/* 30-day trend mini chart (text-based) */}
      {dailyStats.length > 0 && (
        <section className="ai-section">
          <h2 className="ai-section-title">
            📅 {isAr ? 'اتجاه درجة الحرارة (آخر 30 يوم)' : 'Temperature Trend (Last 30 Days)'}
          </h2>
          <div className="card ai-trend-table">
            <div className="trend-header">
              <span>{isAr ? 'التاريخ' : 'Date'}</span>
              <span>{isAr ? 'متوسط الحرارة' : 'Avg Temp'}</span>
              <span>{isAr ? 'متوسط الرطوبة' : 'Avg Humidity'}</span>
              <span>{isAr ? 'عدد القراءات' : 'Readings'}</span>
            </div>
            {dailyStats.slice(-7).map((d, i) => (
              <div key={i} className={`trend-row ${d.avg_temp >= 35 ? 'danger' : d.avg_temp >= 30 ? 'warning' : ''}`}>
                <span>{d._id}</span>
                <span className="temp-val">
                  {d.avg_temp ? `${d.avg_temp.toFixed(1)}°C` : '--'}
                  {d.avg_temp >= 35 && ' 🔥'}
                </span>
                <span>{d.avg_hum ? `${d.avg_hum.toFixed(1)}%` : '--'}</span>
                <span>{d.count || 0}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Activity summary */}
      <section className="ai-section">
        <h2 className="ai-section-title">
          ⚙️ {isAr ? 'ملخص النشاط' : 'Activity Summary'}
        </h2>
        <div className="ai-stats-grid">
          <StatCard
            icon="⚡"
            label={isAr ? 'أيام تشغيل المضخة' : 'Pump Active Days'}
            value={pumpActiveDays}
            sub={isAr ? `من أصل ${daysCovered} يوم` : `out of ${daysCovered} days`}
          />
          <StatCard
            icon="🔩"
            label={isAr ? 'أيام تشغيل الحلزون' : 'Auger Active Days'}
            value={augerActiveDays}
            sub={isAr ? `من أصل ${daysCovered} يوم` : `out of ${daysCovered} days`}
          />
          <StatCard
            icon="🌊"
            label={isAr ? 'معدل التدفق الحالي' : 'Current Flow Rate'}
            value={s.flow_lpm != null ? `${s.flow_lpm} L/min` : '--'}
            sub={s.pump ? (isAr ? '✅ المضخة تعمل' : '✅ Pump ON') : (isAr ? 'المضخة متوقفة' : 'Pump OFF')}
          />
          <StatCard
            icon="🔥"
            label={isAr ? 'حساس الحريق' : 'Fire Sensor'}
            value={s.flame ? (isAr ? '🔥 مكتشف' : '🔥 DETECTED') : (isAr ? '✅ آمن' : '✅ Safe')}
            sub={isAr ? `الغاز: ${s.gas ?? '--'} ppm` : `Gas: ${s.gas ?? '--'} ppm`}
          />
        </div>
      </section>

      {/* Coming soon */}
      <section className="ai-section">
        <div className="coming-soon-header">
          <h2 className="ai-section-title">🚀 {isAr ? 'قريباً — ميزات الذكاء الاصطناعي' : 'Coming Soon — AI Features'}</h2>
          <span className="coming-soon-pill">{isAr ? 'قيد التطوير' : 'In Development'}</span>
        </div>
        <div className="coming-soon-list card">
          {comingSoon.map((f, i) => (
            <ComingSoonFeature key={i} {...f} />
          ))}
        </div>
      </section>
    </div>
  );
}
