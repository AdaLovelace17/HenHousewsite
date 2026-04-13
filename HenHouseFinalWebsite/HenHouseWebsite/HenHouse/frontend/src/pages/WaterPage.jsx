import React from 'react';
import { useFarm } from '../context/FarmContext';
import { useLanguage } from '../context/LanguageContext';
import WaterSVG from '../components/diagrams/WaterSVG';
import ControlPanel from '../components/ControlPanel';
import './SystemPage.css';

export default function WaterPage() {
  const { sensorData, waterMode, changeMode, sendCommand } = useFarm();
  const { t } = useLanguage();
  const s = sensorData;
  const blockage = s.pump && (s.flow_lpm || 0) === 0;

  return (
    <div className="system-page fade-in">
      <h1 className="page-title">💧 {t('water')}</h1>
      {blockage && (
        <div className="alert-banner">⚠️ {t('blockage')} - {t('pump')} {t('on')}, {t('flow')} = 0</div>
      )}
      <div className="system-layout">
        <div className="diagram-section">
          <WaterSVG data={s} />
        </div>
        <div className="controls-section">
          <div className="data-cards">
            <div className={`data-card ${(s.tank_pct ?? 100) < 20 ? 'status-danger' : 'status-ok'}`}>
              <div className="data-card-icon">🛢️</div>
              <div className="data-card-label">{t('waterLevel')} (Main)</div>
              <div className="data-card-value">{s.tank_pct != null ? `${s.tank_pct}%` : '--'}</div>
            </div>
            <div className={`data-card ${(s.trough_pct || 0) < 20 ? 'status-warning' : ''}`}>
              <div className="data-card-icon">🪣</div>
              <div className="data-card-label">{t('waterLevel')} (Trough)</div>
              <div className="data-card-value">{s.trough_pct != null ? `${s.trough_pct}%` : '--'}</div>
            </div>
            <div className={`data-card ${s.pump ? 'status-ok' : ''}`}>
              <div className="data-card-icon">⚡</div>
              <div className="data-card-label">{t('pump')}</div>
              <div className="data-card-value">{s.pump ? t('on') : t('off')}</div>
            </div>
            <div className={`data-card ${blockage ? 'status-danger' : ''}`}>
              <div className="data-card-icon">🌊</div>
              <div className="data-card-label">{t('flow')}</div>
              <div className="data-card-value">{s.flow_lpm != null ? `${s.flow_lpm} L/min` : '--'}</div>
            </div>
          </div>

          <ControlPanel
            title={t('water')}
            mode={waterMode}
            onModeChange={(mode) => changeMode('water', mode)}
            controls={[
              {
                label: t('pump'),
                icon: '⚡',
                active: s.pump,
                onToggle: () => sendCommand('water', 'pump', !s.pump),
                disabled: waterMode === 'auto',
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
