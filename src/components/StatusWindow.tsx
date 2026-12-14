import type { FC } from 'react';
import {
  Award,
  Flame,
  Lock,
  Shield,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import type { ArchiveData, PlayerSystemState } from '../types';
import { SystemCore3D } from './SystemCore3D';

interface StatusWindowProps {
  archive: ArchiveData;
  system: PlayerSystemState;
  onEquipTitle: (titleId: string) => void;
  onSelectAura: (aura: 'cyan' | 'violet' | 'emerald' | 'gold') => void;
}

const AURA_UNLOCKS: Array<{
  id: 'cyan' | 'violet' | 'emerald' | 'gold';
  label: string;
  minLevel: number;
  swatch: string;
}> = [
  { id: 'cyan', label: 'Electric Blue', minLevel: 1, swatch: '#38bdf8' },
  { id: 'violet', label: 'Abyssal Violet', minLevel: 2, swatch: '#a78bfa' },
  { id: 'emerald', label: 'Aether Emerald', minLevel: 5, swatch: '#34d399' },
  { id: 'gold', label: 'Sovereign Gold', minLevel: 10, swatch: '#f59e0b' },
];

export const StatusWindow: FC<StatusWindowProps> = ({
  archive,
  system,
  onEquipTitle,
  onSelectAura,
}) => {
  return (
    <div className="space-y-6">
      {/* Top Grid: 3D Core + Main Status Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2">
          <SystemCore3D system={system} auraMode={archive.coreAuraMode ?? 'cyan'} />
        </div>

        <section className="lg:col-span-3 system-frame rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="space-y-1.5">
              <span className="text-[11px] font-mono-code uppercase tracking-[0.22em] font-semibold" style={{ color: 'var(--accent)' }}>
                [ HUNTER STATUS WINDOW ]
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                {archive.profile.name || 'Player'}
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono-code">
                <span
                  className="px-2.5 py-0.5 rounded-md font-semibold border"
                  style={{
                    color: system.rank.color,
                    borderColor: `${system.rank.color}55`,
                    backgroundColor: `${system.rank.color}18`,
                  }}
                >
                  {system.rank.label} · {system.rank.className.toUpperCase()}
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-md border"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-elevated)',
                    color: 'var(--text-secondary)',
                  }}
                >
                  TITLE: &ldquo;{system.equippedTitle.name}&rdquo;
                </span>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-[10px] font-mono-code uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>LEVEL</p>
                <p className="font-display text-4xl font-bold leading-none" style={{ color: 'var(--accent)' }}>
                  {String(system.level).padStart(2, '0')}
                </p>
              </div>
              <div className="h-11 w-px" style={{ backgroundColor: 'var(--border-subtle)' }} />
              <div className="text-right">
                <p className="text-[10px] font-mono-code uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>STREAK</p>
                <p className="font-display text-2xl font-bold leading-none inline-flex items-center gap-1 mt-1">
                  <Flame className="w-5 h-5 text-amber-400" />
                  {system.activeStreakDays}d
                </p>
              </div>
            </div>
          </div>

          {/* XP Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-mono-code">
              <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                <Zap className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                EXP TO LEVEL {system.level + 1}
              </span>
              <span>
                <strong>{system.xpIntoLevel}</strong>
                <span style={{ color: 'var(--text-muted)' }}> / {system.xpForNextLevel} XP</span>
                <span className="ml-2" style={{ color: 'var(--accent)' }}>({system.progressPercent}%)</span>
              </span>
            </div>
            <div className="w-full h-3 rounded-full overflow-hidden border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.max(2, system.progressPercent)}%`,
                  background: 'linear-gradient(90deg, var(--accent), var(--accent-secondary))',
                }}
              />
            </div>
            <p className="text-[11px] font-mono-code" style={{ color: 'var(--text-muted)' }}>
              {system.totalXp === 0
                ? '0 XP · Begin your journey by completing real quests, chapters, workouts, or journal logs.'
                : `Total Real XP: ${system.totalXp.toLocaleString()} · Zero fake stats, zero edit farming.`}
            </p>
          </div>

          {/* Quick Snapshot Metrics */}
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="rounded-xl p-2.5 border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
              <p className="text-[10px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>Daily Quests</p>
              <p className="font-mono-code text-sm font-bold mt-0.5">
                {system.dailyQuestCompletion.completed}/{system.dailyQuestCompletion.total}
              </p>
            </div>
            <div className="rounded-xl p-2.5 border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
              <p className="text-[10px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>Academic</p>
              <p className="font-mono-code text-sm font-bold mt-0.5">
                {system.academicCompletion.completedChapters}/{system.academicCompletion.totalChapters} ch
              </p>
            </div>
            <div className="rounded-xl p-2.5 border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
              <p className="text-[10px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>Weight Goal</p>
              <p className="font-mono-code text-sm font-bold mt-0.5">
                {archive.physicalProfile.currentWeightKg}→{archive.physicalProfile.targetWeightKg}kg
              </p>
            </div>
          </div>

          {/* 3D Core Aura Cosmetic Selector */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <span className="text-[10px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>
              Core Aura (Cosmetic Unlock):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {AURA_UNLOCKS.map((a) => {
                const unlocked = system.level >= a.minLevel;
                const active = (archive.coreAuraMode ?? 'cyan') === a.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => unlocked && onSelectAura(a.id)}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-mono-code border inline-flex items-center gap-1.5 disabled:opacity-45"
                    style={{
                      borderColor: active ? a.swatch : 'var(--border-subtle)',
                      backgroundColor: active ? `${a.swatch}22` : 'var(--bg-elevated)',
                    }}
                  >
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: a.swatch }} />
                    {a.label} {!unlocked && `(Lv.${a.minLevel})`}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      </div>

      {/* Attributes + Achievements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="surface-card rounded-2xl p-6 space-y-4">
          <div>
            <p className="text-[11px] font-mono-code uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
              [ REAL-LIFE ATTRIBUTES ]
            </p>
            <h3 className="font-display text-xl font-semibold mt-0.5">Transparent Calculations</h3>
          </div>

          <div className="space-y-3.5">
            {system.stats.map((stat) => {
              const pct = Math.min(100, Math.round((stat.value / stat.maxForBar) * 100));
              return (
                <div key={stat.code} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className="font-mono-code font-bold px-1.5 py-0.5 rounded text-[11px]"
                        style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                      >
                        {stat.code}
                      </span>
                      <span className="font-medium">{stat.name}</span>
                    </div>
                    <span className="font-mono-code text-sm font-bold">{stat.value}</span>
                  </div>
                  <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-elevated)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${stat.value === 0 ? 0 : Math.max(6, pct)}%`,
                        background: 'linear-gradient(90deg, var(--accent), var(--accent-secondary))',
                      }}
                    />
                  </div>
                  <p className="text-[11px] font-mono-code" style={{ color: 'var(--text-muted)' }}>
                    {stat.sourceSummary}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="surface-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] font-mono-code uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
                [ ACHIEVEMENTS ]
              </p>
              <h3 className="font-display text-xl font-semibold mt-0.5">Earned Badges</h3>
            </div>
            <span className="text-xs font-mono-code" style={{ color: 'var(--text-muted)' }}>
              {system.badges.filter((b) => b.unlocked).length}/{system.badges.length}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {system.badges.map((b) => (
              <div
                key={b.id}
                className="p-3.5 rounded-xl border space-y-1"
                style={{
                  backgroundColor: b.unlocked ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: b.unlocked ? 'var(--border-strong)' : 'var(--border-subtle)',
                  opacity: b.unlocked ? 1 : 0.6,
                }}
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  {b.unlocked ? (
                    <Award className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                  ) : (
                    <Lock className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                  )}
                  <span>{b.name}</span>
                </div>
                <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                  {b.detail}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Cosmetic Titles */}
      <section className="surface-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-[11px] font-mono-code uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>
              [ COSMETIC TITLES ]
            </p>
            <h3 className="font-display text-xl font-semibold mt-0.5">Unlocked Titles</h3>
          </div>
          <span className="text-xs font-mono-code" style={{ color: 'var(--text-muted)' }}>
            {system.titles.filter((t) => t.unlocked).length}/{system.titles.length} Unlocked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {system.titles.map((title) => {
            const isEquipped = system.equippedTitle.id === title.id;
            return (
              <button
                key={title.id}
                type="button"
                disabled={!title.unlocked}
                onClick={() => title.unlocked && onEquipTitle(title.id)}
                className="text-left p-4 rounded-xl border transition disabled:opacity-50 disabled:cursor-not-allowed"
                style={{
                  backgroundColor: isEquipped ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: isEquipped ? 'var(--border-strong)' : 'var(--border-subtle)',
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="font-display text-base font-semibold inline-flex items-center gap-1.5">
                    {title.unlocked ? (
                      <Trophy className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
                    ) : (
                      <Lock className="w-3.5 h-3.5" style={{ color: 'var(--text-muted)' }} />
                    )}
                    {title.name}
                  </span>
                  {isEquipped && (
                    <span
                      className="text-[10px] font-mono-code uppercase px-1.5 py-0.5 rounded font-semibold"
                      style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-contrast)' }}
                    >
                      Equipped
                    </span>
                  )}
                </div>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {title.description}
                </p>
                <p className="text-[10px] font-mono-code mt-2" style={{ color: 'var(--text-muted)' }}>
                  {title.unlocked ? 'Click to equip' : `Requires: ${title.requirement}`}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Transparent XP Ledger */}
      <section className="surface-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4" style={{ color: 'var(--accent)' }} />
          <h3 className="font-display text-lg font-semibold">XP Ledger (Real Accomplishment Audit)</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {system.xpBreakdown.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between p-3 rounded-xl border text-xs"
              style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              <div>
                <p className="font-medium">{row.label}</p>
                <p className="font-mono-code text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  {row.count} recorded
                </p>
              </div>
              <span className="font-mono-code font-semibold" style={{ color: 'var(--accent)' }}>
                +{row.xp} XP
              </span>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-2 text-[11px] font-mono-code" style={{ color: 'var(--text-muted)' }}>
          <Sparkles className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
          <span>RANKS: E (Lv.1 Awakened) · D (Lv.5 Initiate) · C (Lv.10 Vanguard) · B (Lv.15 Warden) · A (Lv.22 Sovereign) · S (Lv.30 Ascendant) · SS (Lv.40 Apex)</span>
        </div>
      </section>
    </div>
  );
};
