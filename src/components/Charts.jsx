import React, { useState } from 'react';
import { useHrms } from '../context/HrmsContext';

export function DonutChart({
  data = [],
  centerLabel = 'Total',
  centerValue,
  size = 176,
  thickness = 24,
  formatValue,
}) {
  const { theme } = useHrms();
  const isDark = theme === 'dark';
  const [hovered, setHovered] = useState(null);

  const total = data.reduce((sum, d) => sum + Number(d.value || 0), 0);
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;

  let cumulative = 0;
  const segments = data.map((d, idx) => {
    const val = Number(d.value || 0);
    const pct = total > 0 ? val / total : 0;
    const dash = pct * c;
    const offset = -cumulative * c;
    cumulative += pct;
    return { ...d, val, pct, dash, offset, idx };
  });

  const activeSeg = hovered !== null ? segments[hovered] : null;
  const displayVal = activeSeg
    ? formatValue
      ? formatValue(activeSeg.val)
      : activeSeg.val
    : centerValue !== undefined
    ? centerValue
    : total;
  const displayLbl = activeSeg ? activeSeg.label : centerLabel;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-6">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={isDark ? '#242736' : '#e2e8f0'}
            strokeWidth={thickness}
          />
          {total > 0 &&
            segments.map((seg) => (
              <circle
                key={seg.label}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={seg.color}
                strokeWidth={hovered === seg.idx ? thickness + 4 : thickness}
                strokeDasharray={`${seg.dash} ${c}`}
                strokeDashoffset={seg.offset}
                strokeLinecap="butt"
                className="transition-all duration-300 cursor-pointer"
                onMouseEnter={() => setHovered(seg.idx)}
                onMouseLeave={() => setHovered(null)}
              />
            ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-3">
          <span className={`text-lg font-bold leading-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>
            {displayVal}
          </span>
              <span className={`text-[11px] font-medium truncate max-w-[100px] ${isDark ? 'text-slate-300' : 'text-slate-500'}`}>
                {displayLbl}
              </span>
            </div>
          </div>

          <div className="flex-1 w-full space-y-2">
            {segments.map((seg) => {
              const pctStr = total > 0 ? Math.round(seg.pct * 100) : 0;
              return (
                <div
                  key={seg.label}
                  onMouseEnter={() => setHovered(seg.idx)}
                  onMouseLeave={() => setHovered(null)}
                  className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded text-xs transition-colors cursor-pointer ${
                    hovered === seg.idx
                      ? isDark
                        ? 'bg-white/10'
                        : 'bg-[#dde2e8]'
                      : ''
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className={`font-medium truncate ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>{seg.label}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 font-mono text-[11px]">
                    <span className={`font-semibold ${isDark ? 'text-white' : 'text-slate-900'}`}>{formatValue ? formatValue(seg.val) : seg.val}</span>
                    <span className={`w-9 text-right ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{pctStr}%</span>
                  </div>
                </div>
              );
            })}
          </div>
    </div>
  );
}

export function BarChart({ data = [], height = 180, formatValue }) {
  const { theme } = useHrms();
  const isDark = theme === 'dark';
  const [hovered, setHovered] = useState(null);
  const max = Math.max(1, ...data.map((d) => Number(d.value || 0)));

  return (
    <div className="space-y-3">
      <div className="flex items-end gap-3 pt-6" style={{ height }}>
        {data.map((d, idx) => {
          const val = Number(d.value || 0);
          const pct = Math.max(6, Math.round((val / max) * 100));
          const isHov = hovered === idx;
          return (
            <div
              key={d.label}
              onMouseEnter={() => setHovered(idx)}
              onMouseLeave={() => setHovered(null)}
              className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 cursor-pointer group"
            >
              <span
                className={`text-[11px] font-bold transition-transform ${
                  isHov ? 'scale-110' : ''
                } ${isDark ? 'text-zinc-200' : 'text-slate-700'}`}
              >
                {formatValue ? formatValue(val) : val}
              </span>
              <div className="w-full flex-1 flex items-end justify-center">
                <div
                  className="w-full max-w-[44px] rounded-t-xl transition-all duration-200 shadow-sm hover:-translate-y-0.5"
                  style={{
                    height: `${pct}%`,
                    background: d.gradient || d.color || 'linear-gradient(180deg, #0ea5e9, #0f4c81)',
                    opacity: hovered !== null && !isHov ? 0.65 : 1,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-3 border-t border-slate-200/70 pt-2">
        {data.map((d) => (
          <div key={d.label} className="flex-1 text-center text-[11px] font-medium text-slate-500 truncate">
            {d.label}
          </div>
        ))}
      </div>
    </div>
  );
}

export function AreaTrendChart({ data = [], color = '#6366f1', height = 160 }) {
  const { theme } = useHrms();
  const isDark = theme === 'dark';
  const [hovered, setHovered] = useState(null);

  if (!data.length) return null;
  const w = 520;
  const h = height;
  const padX = 24;
  const padY = 20;
  const max = Math.max(1, ...data.map((d) => Number(d.value || 0)));

  const pts = data.map((d, i) => {
    const x = data.length === 1 ? w / 2 : padX + (i / (data.length - 1)) * (w - padX * 2);
    const y = h - padY - (Number(d.value || 0) / max) * (h - padY * 2);
    return { x, y, ...d, idx: i };
  });

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  const areaPath = `${linePath} L ${pts[pts.length - 1].x} ${h - padY} L ${pts[0].x} ${h - padY} Z`;

  return (
    <div className="space-y-2">
      <div className="relative">
        <svg viewBox={`0 0 ${w} ${h}`} className="w-full overflow-visible">
          <defs>
            <linearGradient id="areaGradIndigo" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.35" />
              <stop offset="100%" stopColor={color} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {[0.25, 0.5, 0.75, 1].map((g) => {
            const gy = h - padY - g * (h - padY * 2);
            return (
              <line
                key={g}
                x1={padX}
                y1={gy}
                x2={w - padX}
                y2={gy}
                stroke={isDark ? '#252836' : '#e2e8f0'}
                strokeDasharray="4 4"
              />
            );
          })}
          <path d={areaPath} fill="url(#areaGradIndigo)" />
          <path d={linePath} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          {pts.map((p) => (
            <g
              key={p.label}
              onMouseEnter={() => setHovered(p.idx)}
              onMouseLeave={() => setHovered(null)}
              className="cursor-pointer"
            >
              <circle
                cx={p.x}
                cy={p.y}
                r={hovered === p.idx ? 7 : 4.5}
                fill={isDark ? '#141519' : '#ffffff'}
                stroke={color}
                strokeWidth="3"
              />
              {hovered === p.idx && (
                <g transform={`translate(${p.x}, ${Math.max(14, p.y - 16)})`}>
                  <rect x="-28" y="-14" width="56" height="20" rx="4" fill="#232a35" />
                  <text x="0" y="-1" textAnchor="middle" fill="#f1f5f9" fontSize="10" fontWeight="bold">
                    {p.value}{p.suffix || ''}
                  </text>
                </g>
              )}
            </g>
          ))}
        </svg>
      </div>
      <div className="flex justify-between px-2 text-[11px] font-medium text-slate-500">
        {pts.map((p) => (
          <span key={p.label}>{p.label}</span>
        ))}
      </div>
    </div>
  );
}
