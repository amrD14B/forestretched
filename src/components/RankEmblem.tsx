import type { FC } from 'react';

const poly = (n: number, r: number, rot = -Math.PI / 2) =>
  Array.from({ length: n }, (_, i) => {
    const a = rot + (i * 2 * Math.PI) / n;
    return `${(24 + Math.cos(a) * r).toFixed(1)},${(24 + Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');

const star = (points: number, outer: number, inner: number) =>
  Array.from({ length: points * 2 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const r = i % 2 === 0 ? outer : inner;
    return `${(24 + Math.cos(a) * r).toFixed(1)},${(24 + Math.sin(a) * r).toFixed(1)}`;
  }).join(' ');

/** Rank emblem. Tier 1-4 changes shape and detail as the player levels up. */
export const RankEmblem: FC<{ tier: number; size?: number }> = ({ tier, size = 44 }) => {
  const stroke = 'var(--accent)';
  const alt = 'var(--accent-secondary)';
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" className="shrink-0">
      {tier <= 1 && (
        <>
          <rect x="6" y="6" width="36" height="36" fill="var(--accent-soft)" stroke={stroke} strokeWidth="2.5" />
          <rect x="18" y="18" width="12" height="12" fill={stroke} />
        </>
      )}
      {tier === 2 && (
        <>
          <polygon points={poly(6, 20)} fill="var(--accent-soft)" stroke={stroke} strokeWidth="2.5" />
          <polygon points={poly(4, 9)} fill={stroke} />
        </>
      )}
      {tier === 3 && (
        <>
          <polygon points={poly(8, 21, -Math.PI / 8)} fill="var(--accent-soft)" stroke={stroke} strokeWidth="2.5" />
          <polygon points={poly(8, 15, -Math.PI / 8)} fill="none" stroke={alt} strokeWidth="1.5" />
          <polygon points={poly(4, 8)} fill={alt} />
        </>
      )}
      {tier >= 4 && (
        <>
          <g className="emblem-spin">
            <circle cx="24" cy="24" r="22" fill="none" stroke={alt} strokeWidth="1.5" strokeDasharray="3 4" />
          </g>
          <polygon points={star(8, 20, 11)} fill="var(--accent-soft)" stroke={stroke} strokeWidth="2.5" strokeLinejoin="miter" />
          <polygon points={poly(4, 7)} fill={alt} />
        </>
      )}
    </svg>
  );
};

export const tierForLevel = (level: number) => (level >= 20 ? 4 : level >= 10 ? 3 : level >= 5 ? 2 : 1);
