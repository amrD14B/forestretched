import { useMemo, useState, type FC, type FormEvent } from 'react';
import { Dumbbell, Plus, Save, Scale, Trash2 } from 'lucide-react';
import type { ActivityLog, PhysicalProfile, WeightEntry } from '../types';
import { formatDisplayDate, makeId, todayIso } from '../utils/storage';

interface PhysicalModuleProps {
  profile: PhysicalProfile;
  activityLogs: ActivityLog[];
  workoutDaysThisWeek: number;
  onSaveProfile: (profile: PhysicalProfile) => void;
  onNotify: (text: string, type?: 'info' | 'success' | 'error') => void;
}

export const PhysicalModule: FC<PhysicalModuleProps> = ({
  profile,
  activityLogs,
  workoutDaysThisWeek,
  onSaveProfile,
  onNotify,
}) => {
  const [draft, setDraft] = useState<PhysicalProfile>(profile);
  const [logDate, setLogDate] = useState(todayIso());
  const [logWeight, setLogWeight] = useState(String(profile.currentWeightKg));
  const [logNote, setLogNote] = useState('');

  const update = <K extends keyof PhysicalProfile>(key: K, value: PhysicalProfile[K]) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const totalToLose = Math.max(0.1, profile.startingWeightKg - profile.targetWeightKg);
  const lostSoFar = Math.max(0, profile.startingWeightKg - profile.currentWeightKg);
  const progressPct = Math.min(100, Math.max(0, Math.round((lostSoFar / totalToLose) * 100)));
  const remainingKg = Math.max(0, Math.round((profile.currentWeightKg - profile.targetWeightKg) * 10) / 10);

  const sortedWeights = useMemo(
    () => [...profile.weightHistory].sort((a, b) => a.date.localeCompare(b.date)),
    [profile.weightHistory],
  );

  const totalWorkouts = activityLogs.filter((l) => l.workoutCompleted).length;
  const totalKm = activityLogs.reduce((s, l) => s + l.walkingKm, 0);

  const handleSaveSettings = (e: FormEvent) => {
    e.preventDefault();
    onSaveProfile({ ...draft, weightHistory: profile.weightHistory });
    onNotify('Physical profile updated.', 'success');
  };

  const addWeightLog = (e: FormEvent) => {
    e.preventDefault();
    const kg = Number(logWeight);
    if (!Number.isFinite(kg) || kg < 30 || kg > 250) {
      onNotify('Please enter a valid weight in kg.', 'error');
      return;
    }
    const entry: WeightEntry = {
      id: makeId('wt'),
      date: logDate,
      weightKg: Math.round(kg * 10) / 10,
      note: logNote.trim() || undefined,
    };
    const nextHistory = [
      ...profile.weightHistory.filter((w) => w.date !== logDate),
      entry,
    ].sort((a, b) => a.date.localeCompare(b.date));
    const latest = nextHistory[nextHistory.length - 1];

    const nextProfile: PhysicalProfile = {
      ...draft,
      currentWeightKg: latest ? latest.weightKg : kg,
      weightHistory: nextHistory,
    };
    setDraft(nextProfile);
    onSaveProfile(nextProfile);
    setLogNote('');
    onNotify(`Logged weight: ${entry.weightKg} kg on ${formatDisplayDate(logDate)}`, 'success');
  };

  const deleteWeightLog = (id: string) => {
    const nextHistory = profile.weightHistory.filter((w) => w.id !== id);
    const latest = [...nextHistory].sort((a, b) => a.date.localeCompare(b.date)).pop();
    const nextProfile: PhysicalProfile = {
      ...draft,
      currentWeightKg: latest ? latest.weightKg : draft.startingWeightKg,
      weightHistory: nextHistory,
    };
    setDraft(nextProfile);
    onSaveProfile(nextProfile);
  };

  // SVG chart points
  const chartPoints = useMemo(() => {
    if (sortedWeights.length < 2) return '';
    const minW = Math.min(profile.targetWeightKg, ...sortedWeights.map((w) => w.weightKg)) - 1;
    const maxW = Math.max(profile.startingWeightKg, ...sortedWeights.map((w) => w.weightKg)) + 1;
    const span = Math.max(1, maxW - minW);
    return sortedWeights
      .map((w, idx) => {
        const x = (idx / (sortedWeights.length - 1)) * 280 + 10;
        const y = 95 - ((w.weightKg - minW) / span) * 80;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  }, [sortedWeights, profile.startingWeightKg, profile.targetWeightKg]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-mono-code uppercase tracking-widest" style={{ color: 'var(--accent)' }}>
          Physical Profile · Honest Measurements
        </p>
        <h2 className="font-display text-3xl font-semibold mt-1">Body & Conditioning</h2>
      </div>

      {/* Top Honest Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="surface-card rounded-2xl p-4">
          <p className="text-[10px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>Current / Target</p>
          <p className="font-display text-2xl font-bold mt-1">
            {profile.currentWeightKg} <span className="text-sm font-normal" style={{ color: 'var(--text-muted)' }}>→ {profile.targetWeightKg} kg</span>
          </p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-[10px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>Remaining</p>
          <p className="font-display text-2xl font-bold mt-1" style={{ color: 'var(--accent)' }}>
            {remainingKg} kg
          </p>
          <p className="text-[10px] font-mono-code" style={{ color: 'var(--text-muted)' }}>{profile.targetLabel}</p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-[10px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>Workouts (7d / Total)</p>
          <p className="font-display text-2xl font-bold mt-1">
            {workoutDaysThisWeek} <span className="text-sm font-normal" style={{ color: 'var(--text-muted)' }}>/ {totalWorkouts}</span>
          </p>
          <p className="text-[10px] font-mono-code" style={{ color: 'var(--text-muted)' }}>Target: {profile.workoutFrequency}</p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-[10px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>Total Walked</p>
          <p className="font-display text-2xl font-bold mt-1">{totalKm.toFixed(1)} km</p>
          <p className="text-[10px] font-mono-code" style={{ color: 'var(--text-muted)' }}>Height: {profile.heightCm} cm · Age {profile.age}</p>
        </div>
      </div>

      {/* Progress Bar toward target */}
      <section className="system-frame rounded-2xl p-5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-code">
          <span style={{ color: 'var(--accent)' }}>WEIGHT GOAL PROGRESS ({profile.startingWeightKg} kg → {profile.targetWeightKg} kg)</span>
          <span>{lostSoFar.toFixed(1)} kg lost · {progressPct}%</span>
        </div>
        <div className="w-full h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--bg-elevated)' }}>
          <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(2, progressPct)}%`, backgroundColor: 'var(--accent)' }} />
        </div>
        <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
          Deadline: {profile.targetLabel}. Waist measurement: {profile.waistCm ? `${profile.waistCm} cm` : 'Not provided'}.
        </p>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weight History Logger + Trend */}
        <section className="surface-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h3 className="font-display text-lg font-semibold">Weight History</h3>
          </div>

          <form onSubmit={addWeightLog} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input type="date" value={logDate} onChange={(e) => setLogDate(e.target.value)} className="input-field font-mono-code text-xs" required />
            <input type="number" step="0.1" min="30" max="250" value={logWeight} onChange={(e) => setLogWeight(e.target.value)} placeholder="Weight (kg)" className="input-field font-mono-code text-xs" required />
            <button type="submit" className="btn-primary text-xs">
              <Plus className="w-3.5 h-3.5" /> Log Weight
            </button>
            <input value={logNote} onChange={(e) => setLogNote(e.target.value)} placeholder="Optional note (e.g. morning weigh-in)" className="input-field text-xs sm:col-span-3" />
          </form>

          {sortedWeights.length >= 2 && (
            <div className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
              <svg viewBox="0 0 300 105" className="w-full h-28">
                <polyline
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={chartPoints}
                />
              </svg>
            </div>
          )}

          <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
            {sortedWeights.length === 0 ? (
              <p className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                No weigh-ins recorded yet. Log your first real measurement above.
              </p>
            ) : (
              [...sortedWeights].reverse().map((w) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div>
                    <span className="font-mono-code font-semibold">{w.weightKg} kg</span>
                    <span className="ml-2 font-mono-code text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {formatDisplayDate(w.date)}
                    </span>
                    {w.note && <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>{w.note}</p>}
                  </div>
                  <button type="button" onClick={() => deleteWeightLog(w.id)} className="p-1 opacity-70 hover:opacity-100">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Measurements & Routine Editor */}
        <form onSubmit={handleSaveSettings} className="surface-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Dumbbell className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h3 className="font-display text-lg font-semibold">Measurements & Routine</h3>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              Age
              <input type="number" value={draft.age} onChange={(e) => update('age', Number(e.target.value))} className="input-field" />
            </label>
            <label className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              Height (cm)
              <input type="number" value={draft.heightCm} onChange={(e) => update('heightCm', Number(e.target.value))} className="input-field" />
            </label>
            <label className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              Starting Weight (kg)
              <input type="number" step="0.1" value={draft.startingWeightKg} onChange={(e) => update('startingWeightKg', Number(e.target.value))} className="input-field" />
            </label>
            <label className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              Target Weight (kg)
              <input type="number" step="0.1" value={draft.targetWeightKg} onChange={(e) => update('targetWeightKg', Number(e.target.value))} className="input-field" />
            </label>
            <label className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              Waist (cm, optional)
              <input
                type="number"
                step="0.5"
                value={draft.waistCm ?? ''}
                placeholder="Not provided"
                onChange={(e) => update('waistCm', e.target.value ? Number(e.target.value) : undefined)}
                className="input-field"
              />
            </label>
            <label className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              Daily Walk Target (km)
              <input
                type="number"
                step="0.5"
                value={draft.dailyWalkTargetKm}
                onChange={(e) => update('dailyWalkTargetKm', Number(e.target.value) || 2)}
                className="input-field"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              Deadline
              <input value={draft.targetLabel} onChange={(e) => update('targetLabel', e.target.value)} className="input-field" />
            </label>
            <label className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              Workout Frequency
              <input value={draft.workoutFrequency} onChange={(e) => update('workoutFrequency', e.target.value)} className="input-field" />
            </label>
          </div>

          <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
            Current Routine (one item per line)
            <textarea
              rows={4}
              value={draft.routine.join('\n')}
              onChange={(e) => update('routine', e.target.value.split('\n').filter(Boolean))}
              className="input-field"
            />
          </label>

          <button type="submit" className="btn-primary text-xs">
            <Save className="w-3.5 h-3.5" /> Save Physical Profile
          </button>
        </form>
      </div>
    </div>
  );
};
