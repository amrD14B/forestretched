import type { FC } from 'react';
import { Sparkles } from 'lucide-react';
import type { RankInfo } from '../types';

interface LevelUpModalProps {
  prevLevel: number;
  newLevel: number;
  rank: RankInfo;
  onClose: () => void;
}

export const LevelUpModal: FC<LevelUpModalProps> = ({
  prevLevel,
  newLevel,
  rank,
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="system-frame w-full max-w-md rounded-2xl p-7 text-center space-y-5 fade-in-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono-code uppercase tracking-[0.2em]"
          style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
        >
          <Sparkles className="w-3.5 h-3.5" />
          SYSTEM NOTIFICATION
        </div>

        <div className="space-y-1">
          <h2 className="font-display text-3xl font-bold tracking-tight">LEVEL UP!</h2>
          <p className="text-xs font-mono-code" style={{ color: 'var(--text-secondary)' }}>
            Your recorded real-life accomplishments elevated your level.
          </p>
        </div>

        <div
          className="py-5 px-4 rounded-xl border flex items-center justify-center gap-5"
          style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <p className="text-[10px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>PREVIOUS</p>
            <p className="font-display text-3xl font-bold opacity-60">LV. {String(prevLevel).padStart(2, '0')}</p>
          </div>
          <span className="font-mono-code text-xl" style={{ color: 'var(--accent)' }}>→</span>
          <div>
            <p className="text-[10px] font-mono-code uppercase" style={{ color: 'var(--accent)' }}>CURRENT</p>
            <p className="font-display text-4xl font-bold" style={{ color: 'var(--accent)' }}>LV. {String(newLevel).padStart(2, '0')}</p>
          </div>
        </div>

        <p className="text-xs font-mono-code">
          CURRENT RANK:{' '}
          <strong style={{ color: rank.color }}>
            {rank.label} · {rank.className.toUpperCase()}
          </strong>
        </p>

        <button type="button" onClick={onClose} className="btn-primary w-full font-mono-code uppercase tracking-wider">
          [ ACKNOWLEDGE ]
        </button>
      </div>
    </div>
  );
};
