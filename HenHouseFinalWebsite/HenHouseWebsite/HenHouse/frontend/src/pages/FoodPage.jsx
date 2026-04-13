import React from 'react';
import { useFarm } from '../context/FarmContext';
import { useLanguage } from '../context/LanguageContext';
import FoodSVG from '../components/diagrams/FoodSVG';
import ControlPanel from '../components/ControlPanel';
import './SystemPage.css';

export default function FoodPage() {
  const { sensorData, foodMode, changeMode, sendCommand } = useFarm();
  const { t } = useLanguage();
  const s = sensorData;

  return (
    <div className="system-page fade-in">
      <h1 className="page-title">🌾 {t('food')}</h1>
      <div className="system-layout">
        <div className="diagram-section">
          <FoodSVG data={s} />
        </div>
        <div className="controls-section">
          <div className="data-cards">
            <div className={`data-card ${(s.food_pct ?? 100) < 25 ? 'status-danger' : 'status-ok'}`}>
              <div className="data-card-icon">🌾</div>
              <div className="data-card-label">{t('foodLevel')}</div>
              <div className="data-card-value">{s.food_pct != null ? `${s.food_pct}%` : '--'}</div>
            </div>
            <div className={`data-card ${s.motor ? 'status-ok' : ''}`}>
              <div className="data-card-icon">⚙️</div>
              <div className="data-card-label">{t('auger')}</div>
              <div className="data-card-value">{s.motor ? t('on') : t('off')}</div>
            </div>
          </div>

          <ControlPanel
            title={t('food')}
            mode={foodMode}
            onModeChange={(mode) => changeMode('food', mode)}
            controls={[
              {
                label: t('auger'),
                icon: '⚙️',
                active: s.motor,
                onToggle: () => sendCommand('food', 'auger', !s.motor),
                disabled: foodMode === 'auto',
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
