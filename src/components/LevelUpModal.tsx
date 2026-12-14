import type { FC } from 'react';
import { Zap } from 'lucide-react';
import type { RankInfo } from '../types';
import { RankEmblem, tierForLevel } from './RankEmblem';

interface LevelUpModalProps {
  prevLevel: number;
  newLevel: number;
  rank: RankInfo;
  onClose: () => void;
}

export const LevelUpModal: FC<LevelUpModalProps> = ({ prevLevel, newLevel, rank, onClose }) => {
  return (
    <div
      className="levelup-backdrop fixed inset-0 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="levelup-card system-frame w-full max-w-lg p-8 text-center space-y-6"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Level up"
      >
        <div className="ticker inline-flex items-center gap-2" style={{ color: 'var(--accent)' }}>
          <Zap className="w-3.5 h-3.5" />
          // system notification
        </div>

        <div className="flex justify-center">
          <RankEmblem tier={tierForLevel(newLevel)} size={84} />
        </div>

        <h2 className="levelup-title font-display">Level up</h2>

        <div className="flex items-end justify-center gap-6">
          <div className="opacity-50">
            <p className="ticker">previous</p>
            <p className="font-display text-6xl leading-none" style={{ fontWeight: 900 }}>
              {String(prevLevel).padStart(2, '0')}
            </p>
          </div>
          <span className="font-display text-5xl pb-1" style={{ color: 'var(--accent-secondary)' }}>
            »
          </span>
          <div>
            <p className="ticker" style={{ color: 'var(--accent)' }}>current</p>
            <p className="hud-level" style={{ fontSize: '7.5rem' }}>
              {String(newLevel).padStart(2, '0')}
            </p>
          </div>
        </div>

        <div
          className="py-2.5 px-4 border font-mono-code text-xs uppercase tracking-widest"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
        >
          rank <strong style={{ color: rank.color }}>{rank.label}</strong> · {rank.className}
        </div>

        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          Your recorded real-life accomplishments elevated your level.
        </p>

        <button type="button" onClick={onClose} className="btn-primary w-full">
          Acknowledge
        </button>
      </div>
    </div>
  );
};
