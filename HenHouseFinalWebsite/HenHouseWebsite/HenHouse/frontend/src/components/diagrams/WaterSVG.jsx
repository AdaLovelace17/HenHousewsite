import React from 'react';
import './diagrams.css';

export default function WaterSVG({ data, mini }) {
  const { tank_pct = 60, trough_pct = 40, pump, flow_lpm, online } = data || {};
  const pumpOn = !!pump;
  const flowing = (flow_lpm || 0) > 0;
  const blockage = pumpOn && !flowing;
  const mainFill = Math.max(0, Math.min(100, tank_pct || 0));
  const troughFill = Math.max(0, Math.min(100, trough_pct || 0));

  return (
    <svg viewBox="0 0 400 260" xmlns="http://www.w3.org/2000/svg"
      style={{ width: '100%', height: '100%', maxHeight: mini ? '170px' : '320px' }}
      className={!online && !mini ? 'svg-offline' : ''}
    >
      <defs>
        <linearGradient id="waterGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#4488cc" />
          <stop offset="100%" stopColor="#1155aa" />
        </linearGradient>
        <linearGradient id="tankGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3d2500" />
          <stop offset="100%" stopColor="#2d1a00" />
        </linearGradient>
        <style>{`
          @keyframes pumpPulse {
            0%, 100% { transform: scale(1); opacity: 1; }
            50% { transform: scale(1.1); opacity: 0.8; }
          }
          @keyframes dropletFlow {
            0% { transform: translateX(0); opacity: 1; }
            100% { transform: translateX(30px); opacity: 0; }
          }
          @keyframes waterWave {
            0% { transform: translateX(-20px); }
            100% { transform: translateX(20px); }
          }
          .pump-body { animation: ${pumpOn ? 'pumpPulse 0.8s ease-in-out infinite' : 'none'}; transform-origin: 190px 160px; }
          .droplet { animation: ${flowing ? 'dropletFlow 1s ease infinite' : 'none'}; }
          .droplet:nth-child(2) { animation-delay: 0.33s; }
          .droplet:nth-child(3) { animation-delay: 0.66s; }
          .water-surface { animation: ${flowing ? 'waterWave 2s ease-in-out infinite alternate' : 'none'}; }
        `}</style>
      </defs>

      <rect width="400" height="260" fill="#1a0f00" />
      <text x="200" y="20" fill="#d4a054" fontSize="13" textAnchor="middle" fontWeight="600">Water Flow System</text>

      {/* Main tank */}
      <rect x="20" y="40" width="90" height="140" rx="6" fill="url(#tankGrad)" stroke="#8B5A2B" strokeWidth="2" />
      <rect x="22" y={40 + 140 * (1 - mainFill / 100)} width="86" height={140 * mainFill / 100} rx="4" fill="url(#waterGrad)" opacity="0.8" className="water-surface" />
      <text x="65" y="35" fill="#d4a054" fontSize="10" textAnchor="middle">Main Tank</text>
      <text x="65" y="190" fill="white" fontSize="13" fontWeight="bold" textAnchor="middle">{mainFill}%</text>

      {/* Water level lines */}
      {[25, 50, 75].map(pct => (
        <line key={pct} x1="22" y1={40 + 140 * (1 - pct / 100)} x2="108" y2={40 + 140 * (1 - pct / 100)} stroke="rgba(255,255,255,0.2)" strokeWidth="1" strokeDasharray="3,3" />
      ))}

      {/* Pipe from tank to pump */}
      <rect x="110" y="145" width="60" height="12" rx="6" fill={blockage ? '#ff4444' : '#5c3a10'} stroke={blockage ? '#ff2222' : '#8B5A2B'} strokeWidth="1.5" />

      {/* Flow droplets in pipe */}
      {flowing && (
        <g>
          {[0, 1, 2].map(i => (
            <circle key={i} className="droplet" cx={120 + i * 15} cy="151" r="3" fill="url(#waterGrad)" style={{ animationDelay: `${i * 0.33}s` }} />
          ))}
        </g>
      )}

      {/* Pump */}
      <g className="pump-body">
        <circle cx="190" cy="160" r="22" fill={pumpOn ? '#ff8c00' : '#3d2500'} stroke="#8B5A2B" strokeWidth="2" />
        <text x="190" y="157" fill="white" fontSize="10" textAnchor="middle" fontWeight="bold">⚡</text>
        <text x="190" y="170" fill="white" fontSize="8" textAnchor="middle">PUMP</text>
      </g>
      {pumpOn && (
        <circle cx="190" cy="160" r="28" fill="none" stroke="#ff8c00" strokeWidth="2" opacity="0.4" style={{ animation: 'ripple 1s ease-out infinite' }} />
      )}

      {/* Pipe from pump to trough */}
      <rect x="212" y="145" width="80" height="12" rx="6" fill={blockage ? '#ff4444' : '#5c3a10'} stroke={blockage ? '#ff2222' : '#8B5A2B'} strokeWidth="1.5" />
      {flowing && (
        <g>
          {[0, 1, 2].map(i => (
            <circle key={i} className="droplet" cx={225 + i * 20} cy="151" r="3" fill="url(#waterGrad)" style={{ animationDelay: `${i * 0.33}s` }} />
          ))}
        </g>
      )}

      {/* Blockage warning */}
      {blockage && (
        <text x="190" y="130" fill="#ff4444" fontSize="11" textAnchor="middle" fontWeight="bold" style={{ animation: 'pulse 1s infinite' }}>
          ⚠️ Blockage!
        </text>
      )}

      {/* Trough */}
      <rect x="295" y="110" width="90" height="80" rx="6" fill="url(#tankGrad)" stroke="#8B5A2B" strokeWidth="2" />
      <rect x="297" y={110 + 80 * (1 - troughFill / 100)} width="86" height={80 * troughFill / 100} rx="4" fill="url(#waterGrad)" opacity="0.8" />
      <text x="340" y="105" fill="#d4a054" fontSize="10" textAnchor="middle">Trough</text>
      <text x="340" y="200" fill="white" fontSize="13" fontWeight="bold" textAnchor="middle">{troughFill}%</text>

      {/* Chickens drinking */}
      {[310, 350].map((x, i) => (
        <g key={i} transform={`translate(${x}, 205)`}>
          <ellipse cx="0" cy="0" rx="10" ry="7" fill="#f5d76e" />
          <circle cx="7" cy="-6" r="5" fill="#f5d76e" />
          <polygon points="10,-6 14,-4 10,-2" fill="#ff8c00" />
          <circle cx="9" cy="-7" r="1" fill="#333" />
        </g>
      ))}

      {/* Flow rate display */}
      <rect x="140" y="195" width="100" height="35" rx="6" fill="rgba(45,26,0,0.9)" stroke="#ff8c00" strokeWidth="1" />
      <text x="190" y="210" fill="#d4a054" fontSize="9" textAnchor="middle">Flow Rate</text>
      <text x="190" y="225" fill={flowing ? '#44ff88' : '#888'} fontSize="14" fontWeight="bold" textAnchor="middle">
        {flow_lpm != null ? `${flow_lpm} L/min` : '-- L/min'}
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
