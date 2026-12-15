import { Mountain, Star } from 'lucide-react';
import './HeroBanner.css';

/** Decorative illustration drawn in code: sky, sun or moon, stars, and hills. No external images. */
export function HeroBanner({ variant = 'day', label }: { variant?: 'day' | 'night'; label?: string }) {
  return (
    <div className={`hb-root hb-${variant}`} aria-hidden={label ? undefined : true} role={label ? 'img' : undefined} aria-label={label}>
      <svg viewBox="0 0 400 120" preserveAspectRatio="xMidYMid meet" className="hb-svg" aria-hidden="true">
        <defs>
          <linearGradient id={`hb-sky-${variant}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" className="hb-sky-top" />
            <stop offset="1" className="hb-sky-bottom" />
          </linearGradient>
        </defs>
        {variant === 'day' ? (
          <>
            <circle cx="320" cy="34" r="18" className="hb-sun" />
            <circle cx="320" cy="34" r="28" className="hb-sun-halo" />
          </>
        ) : (
          <>
            <circle cx="326" cy="30" r="14" className="hb-moon" />
            <circle cx="332" cy="26" r="12" className="hb-moon-cut" />
          </>
        )}
        <g className="hb-stars">
          <circle cx="60" cy="20" r="1.6" />
          <circle cx="140" cy="36" r="1.2" />
          <circle cx="200" cy="14" r="1.4" />
          <circle cx="260" cy="48" r="1" />
          <circle cx="90" cy="54" r="1.1" />
        </g>
        <path d="M-600 92 Q-540 60 -480 84 T-320 80 T-120 70 T40 80 T240 70 T400 78 T560 70 T720 80 T900 70 L900 120 L-600 120 Z" className="hb-hill-back" />
        <path d="M-600 106 Q-510 84 -420 102 T-240 96 T-40 100 T160 96 T360 102 T560 96 T720 102 T900 96 L900 120 L-600 120 Z" className="hb-hill-front" />
        <g className="hb-tree">
          <path d="M150 104 L158 84 L166 104 Z" />
          <path d="M226 102 L233 82 L240 102 Z" />
        </g>
      </svg>
      <span className="hb-icon-badge">{variant === 'day' ? <Mountain size={16} /> : <Star size={16} />}</span>
    </div>
  );
}
