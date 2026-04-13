import React from 'react';
import './diagrams.css';

export default function FoodSVG({ data, mini }) {
  const { food_pct = 70, motor, online } = data || {};
  const augerOn = !!motor;
  const hopperFill = Math.max(0, Math.min(100, food_pct || 0));

  return (
    <svg viewBox="0 0 400 260" xmlns="http://www.w3.org/2000/svg"
      style={{ width: '100%', height: '100%', maxHeight: mini ? '170px' : '320px' }}
      className={!online && !mini ? 'svg-offline' : ''}
    >
      <defs>
        <linearGradient id="grainGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#d4a054" />
          <stop offset="100%" stopColor="#8B5A10" />
        </linearGradient>
        <linearGradient id="hopperGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4d2c00" />
          <stop offset="100%" stopColor="#2d1a00" />
        </linearGradient>
        <style>{`
          @keyframes augerRotate {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          @keyframes particleFall {
            0% { transform: translate(0, 0); opacity: 1; }
            100% { transform: translate(5px, 25px); opacity: 0; }
          }
          .auger-helix { animation: ${augerOn ? 'augerRotate 0.5s linear infinite' : 'none'}; transform-origin: center; }
          .grain-particle { animation: ${augerOn ? 'particleFall 0.8s ease-in infinite' : 'none'}; }
          .grain-particle:nth-child(2) { animation-delay: 0.27s; }
          .grain-particle:nth-child(3) { animation-delay: 0.54s; }
        `}</style>
      </defs>

      <rect width="400" height="260" fill="#1a0f00" />
      <text x="200" y="20" fill="#d4a054" fontSize="13" textAnchor="middle" fontWeight="600">Food Distribution System</text>

      {/* Hopper */}
      <polygon points="60,30 160,30 140,120 80,120" fill="url(#hopperGrad)" stroke="#8B5A2B" strokeWidth="2" />
      {/* Grain fill in hopper */}
      {hopperFill > 0 && (
        <polygon
          points={`63,${30 + 90 * (1 - hopperFill / 100)} ${157 - 17 * (1 - hopperFill / 100)},${30 + 90 * (1 - hopperFill / 100)} ${140},120 ${80},120`}
          fill="url(#grainGrad)"
          opacity="0.85"
        />
      )}
      <text x="110" y="25" fill="#d4a054" fontSize="10" textAnchor="middle">Hopper</text>
      <text x="110" y="80" fill="white" fontSize="14" fontWeight="bold" textAnchor="middle">{hopperFill}%</text>
      <text x="110" y="95" fill="#d4a054" fontSize="9" textAnchor="middle">🌾 grain</text>

      {/* Hopper outlet */}
      <rect x="95" y="118" width="30" height="12" rx="3" fill="#4d2c00" stroke="#8B5A2B" strokeWidth="1.5" />

      {/* Auger tube (diagonal) */}
      <rect x="95" y="128" width="200" height="20" rx="10" fill="#3d2000" stroke={augerOn ? '#ff8c00' : '#8B5A2B'} strokeWidth="2"
        transform="rotate(25, 150, 140)"
      />

      {/* Auger helix */}
      {augerOn && (
        <g className="auger-helix" transform="rotate(25, 150, 140)">
          {[0, 1, 2, 3, 4].map(i => (
            <ellipse key={i} cx={110 + i * 40} cy="138" rx="8" ry="5" fill="none" stroke="#ff8c00" strokeWidth="1.5" opacity="0.6" />
          ))}
        </g>
      )}

      {/* Grain particles */}
      {augerOn && (
        <g transform="translate(260, 200)">
          {[0, 1, 2].map(i => (
            <circle key={i} className="grain-particle" cx={i * 8} cy={i * 5} r="3" fill="#d4a054" style={{ animationDelay: `${i * 0.27}s` }} />
          ))}
        </g>
      )}

      {/* Feed troughs */}
      {[240, 320].map((x, i) => (
        <g key={i}>
          <rect x={x} y="210" width="60" height="30" rx="4" fill="url(#hopperGrad)" stroke="#8B5A2B" strokeWidth="2" />
          <rect x={x + 2} y={210 + 28 * (1 - hopperFill / 100)} width="56" height={28 * hopperFill / 100} rx="3" fill="url(#grainGrad)" opacity="0.8" />
          <text x={x + 30} y="248" fill="white" fontSize="10" textAnchor="middle">{hopperFill}%</text>
        </g>
      ))}

      {/* Chickens eating */}
      {[255, 335].map((x, i) => (
        <g key={i} transform={`translate(${x}, 204)`}>
          <ellipse cx="0" cy="0" rx="10" ry="7" fill="#f5d76e" />
          <circle cx="7" cy="-6" r="5" fill="#f5d76e" />
          <polygon points="10,-6 14,-4 10,-2" fill="#ff8c00" />
          <circle cx="9" cy="-7" r="1" fill="#333" />
        </g>
      ))}

      {/* Auger status */}
      <rect x="20" y="190" width="100" height="40" rx="6" fill="rgba(45,26,0,0.9)" stroke={augerOn ? '#ff8c00' : '#4d3000'} strokeWidth="1.5" />
      <text x="70" y="207" fill="#d4a054" fontSize="9" textAnchor="middle">Auger Motor</text>
      <text x="70" y="224" fill={augerOn ? '#ff8c00' : '#888'} fontSize="13" fontWeight="bold" textAnchor="middle">
        {augerOn ? '⚙️ Running' : '⭕ Stopped'}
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
