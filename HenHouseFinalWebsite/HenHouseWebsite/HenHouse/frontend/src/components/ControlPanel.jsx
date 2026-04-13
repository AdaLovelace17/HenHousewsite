import React from 'react';
import { useLanguage } from '../context/LanguageContext';
import './ControlPanel.css';

export default function ControlPanel({ title, mode, onModeChange, controls }) {
  const { t } = useLanguage();

  return (
    <div className="control-panel card">
      <div className="panel-header">
        <h3 className="panel-title">{t('controlPanel')}</h3>
        <div className="mode-toggle">
          <button
            className={`mode-btn ${mode === 'auto' ? 'active' : ''}`}
            onClick={() => onModeChange('auto')}
          >
            {t('auto')}
          </button>
          <button
            className={`mode-btn ${mode === 'manual' ? 'active' : ''}`}
            onClick={() => onModeChange('manual')}
          >
            {t('manual')}
          </button>
        </div>
      </div>

      {mode === 'auto' && (
        <p className="auto-notice">⚙️ {t('auto')} mode — system is self-regulating</p>
      )}

      <div className="controls-list">
        {controls.map((ctrl, i) => (
          <div key={i} className={`control-item ${ctrl.disabled ? 'disabled' : ''}`}>
            <div className="control-info">
              <span className="control-icon">{ctrl.icon}</span>
              <span className="control-label">{ctrl.label}</span>
            </div>
            <button
              className={`toggle-switch ${ctrl.active ? 'on' : 'off'}`}
              onClick={ctrl.onToggle}
              disabled={ctrl.disabled}
            >
              <span className="toggle-knob"></span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
