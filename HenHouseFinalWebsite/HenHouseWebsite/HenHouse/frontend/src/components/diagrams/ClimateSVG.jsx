import React from 'react';
import './diagrams.css';

export default function ClimateSVG({ data, mini }) {
  const { temp, hum, fan, window: windowOpen, online } = data || {};
  const fanOn = !!fan;
  const isWindowOpen = !!windowOpen;
  const tempCritical = temp > 35;
  const bgColor = tempCritical ? '#3d1000' : '#1a0f00';

  return (
    <svg
      viewBox="0 0 400 260"
      xmlns="http://www.w3.org/2000/svg"
      style={{ width: '100%', height: '100%', maxHeight: mini ? '170px' : '320px' }}
      className={!online && !mini ? 'svg-offline' : ''}
    >
      <defs>
        <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={tempCritical ? '#4d1500' : '#2d1800'} />
          <stop offset="100%" stopColor={bgColor} />
        </linearGradient>
        <linearGradient id="wallGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#5c3a10" />
          <stop offset="100%" stopColor="#3d2000" />
        </linearGradient>
        <style>{`
          @keyframes fanSpin {
            from { transform-origin: 200px 70px; transform: rotate(0deg); }
            to { transform-origin: 200px 70px; transform: rotate(360deg); }
          }
          @keyframes airFlow {
            0% { opacity: 0; transform: translateX(0); }
            50% { opacity: 0.8; }
            100% { opacity: 0; transform: translateX(30px); }
          }
          .fan-blade { animation: ${fanOn ? 'fanSpin 0.8s linear infinite' : 'none'}; transform-origin: 200px 70px; }
          .air-arrow { animation: ${fanOn ? 'airFlow 1.5s ease-in-out infinite' : 'none'}; }
          .air-arrow:nth-child(2) { animation-delay: 0.5s; }
          .air-arrow:nth-child(3) { animation-delay: 1s; }
        `}</style>
      </defs>

      <rect width="400" height="260" fill="url(#skyGrad)" />

      {/* House walls */}
      <polygon points="30,140 370,140 370,240 30,240" fill="url(#wallGrad)" stroke="#8B5A2B" strokeWidth="2" />
      {/* Roof */}
      <polygon points="10,142 200,50 390,142" fill="#4a2c0a" stroke="#8B5A2B" strokeWidth="2" />

      {/* Ceiling fan */}
      <g className="fan-blade">
        <ellipse cx="200" cy="70" rx="35" ry="8" fill="#d4a054" opacity="0.8" transform="rotate(-45, 200, 70)" />
        <ellipse cx="200" cy="70" rx="35" ry="8" fill="#d4a054" opacity="0.8" transform="rotate(45, 200, 70)" />
        <ellipse cx="200" cy="70" rx="35" ry="8" fill="#d4a054" opacity="0.8" transform="rotate(0, 200, 70)" />
        <ellipse cx="200" cy="70" rx="35" ry="8" fill="#d4a054" opacity="0.8" transform="rotate(90, 200, 70)" />
      </g>
      <circle cx="200" cy="70" r="8" fill="#ff8c00" />
      <line x1="200" y1="55" x2="200" y2="75" stroke="#666" strokeWidth="2" />

      {/* Air flow arrows */}
      {fanOn && (
        <g>
          {[0, 1, 2].map(i => (
            <g key={i} className="air-arrow" style={{ animationDelay: `${i * 0.5}s` }}>
              <path d={`M ${80 + i * 80},100 L ${100 + i * 80},100`} stroke="#88ccff" strokeWidth="2" opacity="0.6" />
              <path d={`M ${80 + i * 80},110 L ${100 + i * 80},110`} stroke="#88ccff" strokeWidth="1.5" opacity="0.4" />
            </g>
          ))}
        </g>
      )}

      {/* Windows */}
      {[100, 260].map((x, i) => (
        <g key={i}>
          <rect x={x} y="160" width="60" height="50" rx="4" fill={isWindowOpen ? '#88ccff' : '#2d4a6a'} stroke="#8B5A2B" strokeWidth="2" opacity="0.7" />
          {isWindowOpen ? (
            <line x1={x} y1="185" x2={x + 60} y2="185" stroke="#4488aa" strokeWidth="1" />
          ) : (
            <>
              <line x1={x + 30} y1="160" x2={x + 30} y2="210" stroke="#4488aa" strokeWidth="1" />
              <line x1={x} y1="185" x2={x + 60} y2="185" stroke="#4488aa" strokeWidth="1" />
            </>
          )}
          <text x={x + 30} y="225" fill="#d4a054" fontSize="9" textAnchor="middle">
            {isWindowOpen ? '↕ Open' : '☐ Closed'}
          </text>
        </g>
      ))}

      {/* Door */}
      <rect x="165" y="185" width="50" height="55" rx="4" fill="#2d1a00" stroke="#8B5A2B" strokeWidth="2" />
      <circle cx="175" cy="213" r="3" fill="#ff8c00" />

      {/* Small chickens */}
      {[60, 320].map((x, i) => (
        <g key={i} transform={`translate(${x}, 210)`}>
          <ellipse cx="0" cy="0" rx="12" ry="9" fill="#f5d76e" />
          <circle cx="8" cy="-7" r="6" fill="#f5d76e" />
          <polygon points="12,-7 16,-5 12,-3" fill="#ff8c00" />
          <circle cx="10" cy="-8" r="1" fill="#333" />
        </g>
      ))}

      {/* Temperature display */}
      <rect x="290" y="155" width="80" height="50" rx="8" fill="rgba(45,26,0,0.85)" stroke="#ff8c00" strokeWidth="1" />
      <text x="330" y="172" fill="#d4a054" fontSize="10" textAnchor="middle">🌡️ Temp</text>
      <text x="330" y="192" fill={tempCritical ? '#ff4444' : '#fff8f0'} fontSize="16" fontWeight="bold" textAnchor="middle">
        {temp != null ? `${temp}°C` : '--'}
      </text>
      <text x="330" y="205" fill="#d4a054" fontSize="9" textAnchor="middle">
        💧 {hum != null ? `${hum}%` : '--'}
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
