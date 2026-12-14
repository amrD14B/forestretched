import type { FC } from 'react';
import type { StatBlock } from '../types';

interface StatRadarProps {
  stats: StatBlock[];
  size?: number;
}

/** Pentagon radar of the five real-life attributes, drawn with theme variables. */
export const StatRadar: FC<StatRadarProps> = ({ stats, size = 190 }) => {
  const c = size / 2;
  const R = size * 0.36;
  const n = Math.max(stats.length, 3);
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i: number, r: number) =>
    `${(c + Math.cos(angle(i)) * r).toFixed(1)},${(c + Math.sin(angle(i)) * r).toFixed(1)}`;
  const ring = (f: number) => stats.map((_, i) => pt(i, R * f)).join(' ');
  const shape = stats
    .map((s, i) => {
      const v = s.maxForBar > 0 ? Math.min(1, s.value / s.maxForBar) : 0;
      return pt(i, R * Math.max(0.05, v));
    })
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width="100%"
      style={{ maxWidth: size }}
      role="img"
      aria-label="Attribute radar chart"
    >
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon key={f} points={ring(f)} fill="none" stroke="var(--border-subtle)" strokeWidth={f === 1 ? 1.5 : 1} />
      ))}
      {stats.map((_, i) => (
        <line
          key={i}
          x1={c}
          y1={c}
          x2={c + Math.cos(angle(i)) * R}
          y2={c + Math.sin(angle(i)) * R}
          stroke="var(--border-subtle)"
        />
      ))}
      <polygon points={shape} fill="var(--accent)" fillOpacity={0.28} stroke="var(--accent)" strokeWidth={2.5} strokeLinejoin="miter" />
      {stats.map((s, i) => {
        const v = s.maxForBar > 0 ? Math.min(1, s.value / s.maxForBar) : 0;
        const [x, y] = pt(i, R * Math.max(0.05, v)).split(',').map(Number);
        const lx = c + Math.cos(angle(i)) * (R + 16);
        const ly = c + Math.sin(angle(i)) * (R + 16);
        return (
          <g key={s.code}>
            <rect x={x - 3.5} y={y - 3.5} width={7} height={7} fill="var(--accent-secondary)" />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize={10}
              fontWeight={700}
              fill="var(--text-secondary)"
              style={{ fontFamily: 'var(--font-mono)', letterSpacing: '0.08em' }}
            >
              {s.code}
            </text>
          </g>
        );
      })}
    </svg>
  );
};
