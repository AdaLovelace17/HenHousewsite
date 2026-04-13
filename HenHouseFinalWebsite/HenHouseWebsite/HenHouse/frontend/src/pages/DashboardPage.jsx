import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useFarm } from '../context/FarmContext';
import { useLanguage } from '../context/LanguageContext';
import ClimateSVG from '../components/diagrams/ClimateSVG';
import WaterSVG from '../components/diagrams/WaterSVG';
import FoodSVG from '../components/diagrams/FoodSVG';
import FireSVG from '../components/diagrams/FireSVG';
import './DashboardPage.css';

function StatCard({ icon, label, value, unit, status }) {
  return (
    <div className={`stat-card ${status || ''}`}>
      <div className="stat-icon">{icon}</div>
      <div className="stat-info">
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value != null ? `${value}${unit || ''}` : '--'}</div>
      </div>
    </div>
  );
}

function MiniDiagramCard({ title, path, children, alert }) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  return (
    <div className={`mini-diagram-card ${alert ? 'alert' : ''}`} onClick={() => navigate(path)}>
      <div className="mini-diagram-header">
        <span className="mini-diagram-title">{title}</span>
        {alert && <span className="alert-badge">⚠️</span>}
      </div>
      <div className="mini-diagram-body">{children}</div>
      <div className="mini-diagram-footer">{t('clickForDetails')}</div>
    </div>
  );
}

export default function DashboardPage() {
  const { sensorData, climateMode, waterMode, foodMode } = useFarm();
  const { t } = useLanguage();
  const s = sensorData || {};

  const tempStatus  = s.temp > 35 ? 'danger' : s.temp > 30 ? 'warning' : '';
  const waterAlert  = s.pump && (s.flow_lpm || 0) === 0;
  const fireAlert   = s.flame;
  const gasAlert    = s.gas > 1500;

  return (
    <div className="dashboard-page fade-in">
      <h1 className="page-title">🏠 {t('farmOverview')}</h1>

      {!s.online && s.timestamp && (
        <div className="offline-banner">⚠️ {t('offline')} — {t('lastUpdate')}: {new Date(s.timestamp).toLocaleTimeString()}</div>
      )}

      <div className="stats-grid">
        <StatCard icon="🌡️" label={t('temperature')}  value={s.temp}       unit="°C"  status={tempStatus} />
        <StatCard icon="💧" label={t('humidity')}      value={s.hum}        unit="%"   />
        <StatCard icon="🌡️" label={t('outsideTemp') || 'Out Temp'}  value={s.out_temp}   unit="°C"  />
        <StatCard icon="💧" label={t('outsideHum')  || 'Out Humidity'} value={s.out_hum} unit="%"   />
        <StatCard icon="☁️" label="Gas (MQ-2)"         value={s.gas}                  status={gasAlert ? 'danger' : ''} />
        <StatCard icon="🛢️" label={t('waterLevel')}   value={s.tank_pct}   unit="%"   status={(s.tank_pct ?? 100) < 20 ? 'danger' : ''} />
        <StatCard icon="🪣" label="Trough"              value={s.trough_pct} unit="%"   />
        <StatCard icon="🌾" label={t('foodLevel')}     value={s.food_pct}   unit="%"   status={(s.food_pct ?? 100) < 25 ? 'warning' : ''} />
        <StatCard icon={s.fan   ? '🌀' : '⭕'} label={t('fan')}       value={s.fan   ? t('on') : t('off')} />
        <StatCard icon={s.pump  ? '⚡' : '⭕'} label={t('pump')}      value={s.pump  ? t('on') : t('off')} />
        <StatCard icon={s.flame ? '🔥' : '✅'} label={t('fireStatus')} value={s.flame ? t('danger') : t('safe')} status={s.flame ? 'danger' : ''} />
        <StatCard icon={s.motor ? '⚙️' : '⭕'} label={t('auger')}     value={s.motor ? t('on') : t('off')} />
      </div>

      <h2 className="section-title">{t('farmStatus')}</h2>
      <div className="mini-diagrams-grid">
        <MiniDiagramCard title={t('climateSystem')} path="/climate">
          <ClimateSVG data={s} mini />
        </MiniDiagramCard>
        <MiniDiagramCard title={t('waterSystem')} path="/water" alert={waterAlert}>
          <WaterSVG data={s} mini />
        </MiniDiagramCard>
        <MiniDiagramCard title={t('foodSystem')} path="/food">
          <FoodSVG data={s} mini />
        </MiniDiagramCard>
        <MiniDiagramCard title={t('fireSystem')} path="/fire" alert={fireAlert}>
          <FireSVG data={s} mini />
        </MiniDiagramCard>
      </div>
    </div>
  );
}
