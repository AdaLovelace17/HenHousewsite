import React from 'react';
import { useFarm } from '../context/FarmContext';
import { useLanguage } from '../context/LanguageContext';
import FireSVG from '../components/diagrams/FireSVG';
import './SystemPage.css';

export default function FirePage() {
  const { sensorData } = useFarm();
  const { t } = useLanguage();
  const s = sensorData || {};
  const gasAlert = (s.gas ?? 0) > 1500;

  return (
    <div className="system-page fade-in">
      <h1 className="page-title">🔥 {t('fire')}</h1>

      {s.flame && (
        <div className="alert-banner danger">🔥 {t('danger').toUpperCase()} — {t('fireStatus')}</div>
      )}
      {gasAlert && (
        <div className="alert-banner warning">☁️ Gas Level Critical: {s.gas} ppm</div>
      )}

      <div className="system-layout">
        <div className="diagram-section">
          <FireSVG data={s} />
        </div>
        <div className="controls-section">
          <div className="data-cards">
            <div className={`data-card ${s.flame ? 'status-danger' : 'status-ok'}`}>
              <div className="data-card-icon">{s.flame ? '🔥' : '✅'}</div>
              <div className="data-card-label">{t('fireStatus')}</div>
              <div className="data-card-value">{s.flame ? t('danger') : t('safe')}</div>
            </div>
            <div className={`data-card ${gasAlert ? 'status-danger' : 'status-ok'}`}>
              <div className="data-card-icon">☁️</div>
              <div className="data-card-label">Gas (MQ-2)</div>
              <div className="data-card-value">{s.gas != null ? s.gas : '--'}</div>
            </div>
          </div>

          <div className="info-panel card">
            <h3 style={{ color: 'var(--golden)', fontSize: '14px', marginBottom: '12px' }}>
              Sensor Readings
            </h3>
            <div className="reading-row">
              <span>Flame Sensor</span>
              <span style={{ color: s.flame ? 'var(--danger)' : 'var(--success)', fontWeight: 'bold' }}>
                {s.flame ? '🔥 TRIGGERED' : '✅ Clear'}
              </span>
            </div>
            <div className="reading-row">
              <span>Gas Sensor (MQ-2)</span>
              <span style={{ color: gasAlert ? 'var(--danger)' : 'var(--success)', fontWeight: 'bold' }}>
                {s.gas != null ? `${s.gas} ppm` : '--'} {gasAlert ? '⚠️' : ''}
              </span>
            </div>
            <div className="reading-row">
              <span>Safety Status</span>
              <span style={{ color: (s.flame || gasAlert) ? 'var(--danger)' : 'var(--success)', fontWeight: 'bold' }}>
                {(s.flame || gasAlert) ? '🚨 Alert' : '✅ All Safe'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
