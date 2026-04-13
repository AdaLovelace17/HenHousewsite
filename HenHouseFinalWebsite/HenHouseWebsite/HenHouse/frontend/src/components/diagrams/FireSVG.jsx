import React from 'react';
import './diagrams.css';

export default function FireSVG({ data, mini }) {
  const { flame, online } = data || {};
  const fireActive = !!flame;
  const safe = !fireActive;

  return (
    <svg viewBox="0 0 400 260" xmlns="http://www.w3.org/2000/svg"
      style={{ width: '100%', height: '100%', maxHeight: mini ? '170px' : '320px' }}
      className={!online && !mini ? 'svg-offline' : ''}
    >
      <defs>
        <radialGradient id="fireGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ff4400" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#ff0000" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="safeGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#00cc44" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#00cc44" stopOpacity="0" />
        </radialGradient>
        <style>{`
          @keyframes fireFlicker {
            0%, 100% { transform: scale(1) rotate(-2deg); opacity: 1; }
            25% { transform: scale(1.1) rotate(2deg); opacity: 0.9; }
            75% { transform: scale(0.95) rotate(-1deg); opacity: 0.95; }
          }
          @keyframes alarmBlink {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.2; }
          }
          .fire-flame { animation: ${fireActive ? 'fireFlicker 0.4s ease-in-out infinite' : 'none'}; transform-origin: 200px 140px; }
          .alarm-icon { animation: ${fireActive ? 'alarmBlink 0.5s ease-in-out infinite' : 'none'}; }
        `}</style>
      </defs>

      {/* Background */}
      <rect width="400" height="260" fill="#1a0f00" />

      {/* Fire glow */}
      {fireActive && <rect width="400" height="260" fill="url(#fireGlow)" />}
      {safe && <rect width="400" height="260" fill="url(#safeGlow)" />}

      <text x="200" y="20" fill="#d4a054" fontSize="13" textAnchor="middle" fontWeight="600">Fire Safety System</text>

      {/* Room outline */}
      <rect x="50" y="35" width="300" height="180" rx="8" fill="rgba(45,26,0,0.6)" stroke={fireActive ? '#ff4400' : '#00cc44'} strokeWidth={fireActive ? 3 : 2} />

      {/* Dividing wall */}
      <rect x="200" y="35" width="4" height="180" fill="#5c3a10" />

      {/* Fire glow overlay inside room */}
      {fireActive && (
        <rect x="52" y="37" width="296" height="176" rx="6" fill="rgba(255,68,0,0.25)" style={{ animation: 'alarmBlink 0.4s infinite' }} />
      )}

      {/* Flame icon center */}
      <g className="fire-flame">
        {fireActive ? (
          <>
            <path d="M195,180 C195,155 175,155 180,130 C185,115 195,110 200,95 C205,110 215,115 220,130 C225,155 205,155 205,180 Z" fill="#ff6600" />
            <path d="M200,175 C200,160 188,155 192,140 C196,130 200,125 200,115 C204,125 208,130 208,140 C212,155 200,160 200,175 Z" fill="#ff9900" />
            <path d="M200,170 C200,160 194,157 196,148 C198,142 200,140 200,135 C202,140 204,142 204,148 C206,157 200,160 200,170 Z" fill="#ffcc00" />
          </>
        ) : (
          <text x="200" y="150" fontSize="40" textAnchor="middle">✅</text>
        )}
      </g>

      {/* Flame sensor */}
      <rect x="155" y="100" width="30" height="20" rx="4" fill="#3d2500" stroke="#ff8c00" strokeWidth="1.5" />
      <text x="170" y="114" fill="#ff8c00" fontSize="9" textAnchor="middle">🔍</text>
      <text x="170" y="130" fill="#d4a054" fontSize="8" textAnchor="middle">Sensor</text>
      {fireActive && <line x1="170" y1="120" x2="200" y2="140" stroke="#ff4444" strokeWidth="2" strokeDasharray="3,2" />}

      {/* Alarm speaker */}
      <g className="alarm-icon">
        <rect x="290" y="60" width="40" height="40" rx="8" fill={fireActive ? '#ff4444' : '#3d2500'} stroke="#8B5A2B" strokeWidth="2" />
        <text x="310" y="85" fontSize="18" textAnchor="middle">{fireActive ? '🔔' : '🔕'}</text>
      </g>

      {/* Light indicators */}
      {[[80, 60], [310, 60], [80, 180], [310, 180]].map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="12" fill={fireActive ? '#ff4444' : '#ffcc44'} stroke="#8B5A2B" strokeWidth="1.5" />
          <text x={x} y={y + 4} fontSize="10" textAnchor="middle">{fireActive ? '🔴' : '💡'}</text>
        </g>
      ))}

      {/* Status panel */}
      <rect x="70" y="220" width="260" height="32" rx="8" fill="rgba(45,26,0,0.9)" stroke={fireActive ? '#ff4444' : '#44ff88'} strokeWidth="1.5" />
      <text x="200" y="231" fill="#d4a054" fontSize="9" textAnchor="middle">Status</text>
      <text x="200" y="246" fill={fireActive ? '#ff4444' : '#44ff88'} fontSize="13" fontWeight="bold" textAnchor="middle">
        {fireActive ? '🔥 FIRE DETECTED!' : '✅ All Safe'}
      </text>

      {/* Offline overlay */}
      {!online && (
        <g>
          <rect width="400" height="260" fill="rgba(0,0,0,0.5)" />
          <text x="200" y="130" fill="#888" fontSize="16" textAnchor="middle">Offline</text>
        </g>
      )}
    </svg>
  );
}
