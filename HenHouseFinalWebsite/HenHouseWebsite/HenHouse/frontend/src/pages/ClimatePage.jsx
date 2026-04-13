import React from 'react';
import { useFarm } from '../context/FarmContext';
import { useLanguage } from '../context/LanguageContext';
import ClimateSVG from '../components/diagrams/ClimateSVG';
import ControlPanel from '../components/ControlPanel';
import './SystemPage.css';

export default function ClimatePage() {
  const { sensorData, climateMode, changeMode, sendCommand } = useFarm();
  const { t } = useLanguage();
  const s = sensorData;

  const tempStatus = s.temp > 35 ? 'danger' : s.temp > 30 ? 'warning' : 'ok';

  return (
    <div className="system-page fade-in">
      <h1 className="page-title">🌡️ {t('climate')}</h1>
      <div className="system-layout">
        <div className="diagram-section">
          <ClimateSVG data={s} />
        </div>
        <div className="controls-section">
          <div className="data-cards">
            <div className={`data-card status-${tempStatus}`}>
              <div className="data-card-icon">🌡️</div>
              <div className="data-card-label">{t('temperature')} (Inside)</div>
              <div className="data-card-value">{s.temp != null ? `${s.temp}°C` : '--'}</div>
            </div>
            <div className="data-card">
              <div className="data-card-icon">💧</div>
              <div className="data-card-label">{t('humidity')} (Inside)</div>
              <div className="data-card-value">{s.hum != null ? `${s.hum}%` : '--'}</div>
            </div>
            {s.out_temp != null && (
              <div className="data-card">
                <div className="data-card-icon">🌡️</div>
                <div className="data-card-label">{t('outsideTemp') || 'Outside Temp'}</div>
                <div className="data-card-value">{`${s.out_temp}°C`}</div>
              </div>
            )}
            {s.out_hum != null && (
              <div className="data-card">
                <div className="data-card-icon">💧</div>
                <div className="data-card-label">{t('outsideHum') || 'Outside Humidity'}</div>
                <div className="data-card-value">{`${s.out_hum}%`}</div>
              </div>
            )}
            <div className={`data-card ${s.fan ? 'status-ok' : ''}`}>
              <div className="data-card-icon">🌀</div>
              <div className="data-card-label">{t('fan')}</div>
              <div className="data-card-value">{s.fan ? t('on') : t('off')}</div>
            </div>
            <div className={`data-card ${s.window ? 'status-ok' : ''}`}>
              <div className="data-card-icon">🪟</div>
              <div className="data-card-label">{t('windows')}</div>
              <div className="data-card-value">{s.window ? t('open') : t('closed')}</div>
            </div>
          </div>

          <ControlPanel
            title={t('climate')}
            mode={climateMode}
            onModeChange={(mode) => changeMode('climate', mode)}
            controls={[
              {
                label: t('fan'),
                icon: '🌀',
                active: s.fan,
                onToggle: () => sendCommand('climate', 'fan', !s.fan),
                disabled: climateMode === 'auto',
              },
              {
                label: t('windows'),
                icon: '🪟',
                active: s.window,
                onToggle: () => sendCommand('climate', 'windows', s.window ? 0 : 1),
                disabled: climateMode === 'auto',
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
