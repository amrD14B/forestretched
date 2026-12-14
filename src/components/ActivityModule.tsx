import { useEffect, useMemo, useState, type FC } from 'react';
import { Activity, Bike, CheckCircle2, Dumbbell, Footprints, Plus, Save, Trash2 } from 'lucide-react';
import type { ActivityLog, WorkoutExercise } from '../types';
import { formatDisplayDate, makeId, todayIso } from '../utils/storage';

interface ActivityModuleProps {
  logs: ActivityLog[];
  onSaveLogs: (logs: ActivityLog[]) => void;
  onNotify: (text: string, type?: 'info' | 'success' | 'error') => void;
}

const WALK_OPTIONS = [
  { value: 0, label: '0 km' },
  { value: 0.5, label: '0.5 km' },
  { value: 1, label: '1 km' },
  { value: 2, label: '2 km' },
  { value: 3, label: '3 km' },
  { value: 5, label: '5 km' },
  { value: 8, label: '8 km or more' },
];

export const ActivityModule: FC<ActivityModuleProps> = ({ logs, onSaveLogs, onNotify }) => {
  const [selectedDate, setSelectedDate] = useState(todayIso());
  const existing = useMemo(() => logs.find((l) => l.date === selectedDate), [logs, selectedDate]);

  const [walkingKm, setWalkingKm] = useState<number>(0);
  const [bikeUsed, setBikeUsed] = useState<boolean>(false);
  const [workoutCompleted, setWorkoutCompleted] = useState<boolean>(false);
  const [exercises, setExercises] = useState<WorkoutExercise[]>([]);
  const [notes, setNotes] = useState('');

  // Quick add exercise
  const [exName, setExName] = useState('');
  const [exSets, setExSets] = useState('2');
  const [exReps, setExReps] = useState('20');
  const [exWeight, setExWeight] = useState('');

  useEffect(() => {
    setWalkingKm(existing?.walkingKm ?? 0);
    setBikeUsed(existing?.bikeUsed ?? false);
    setWorkoutCompleted(existing?.workoutCompleted ?? false);
    setExercises(existing?.exercises ?? []);
    setNotes(existing?.notes ?? '');
  }, [existing, selectedDate]);

  const addPreset = (name: string, sets: number, reps: number, weightKg?: number) => {
    setExercises((prev) => [...prev, { id: makeId('ex'), name, sets, reps, weightKg }]);
    setWorkoutCompleted(true);
  };

  const addCustomExercise = () => {
    if (!exName.trim()) return;
    setExercises((prev) => [
      ...prev,
      {
        id: makeId('ex'),
        name: exName.trim(),
        sets: Math.max(1, Number(exSets) || 1),
        reps: Math.max(1, Number(exReps) || 1),
        weightKg: exWeight ? Number(exWeight) : undefined,
      },
    ]);
    setWorkoutCompleted(true);
    setExName('');
    setExWeight('');
  };

  const handleSave = () => {
    const entry: ActivityLog = {
      date: selectedDate,
      walkingKm,
      bikeUsed,
      workoutCompleted: workoutCompleted || exercises.length > 0,
      exercises,
      notes: notes.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    const next = [...logs.filter((l) => l.date !== selectedDate), entry];
    onSaveLogs(next);
    onNotify(`Saved activity for ${formatDisplayDate(selectedDate)} (+VIT updated)`, 'success');
  };

  const history = useMemo(() => [...logs].sort((a, b) => b.date.localeCompare(a.date)), [logs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono-code uppercase tracking-widest" style={{ color: 'var(--accent)' }}>
            Daily Activity Tracker · +20 XP Walk · +40 XP Workout
          </p>
          <h2 className="font-display text-3xl font-semibold mt-1">Movement & Training</h2>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
            className="input-field w-auto font-mono-code text-xs"
          />
          <button type="button" onClick={() => setSelectedDate(todayIso())} className="btn-ghost text-xs">
            Today
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 surface-card rounded-2xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-xl font-semibold flex items-center gap-2">
              <Footprints className="w-5 h-5" style={{ color: 'var(--accent)' }} />
              {formatDisplayDate(selectedDate)}
            </h3>
          </div>

          {/* Walking Distance Selector */}
          <div className="space-y-2">
            <label className="text-xs font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>
              Walking Distance
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {WALK_OPTIONS.map((opt) => {
                const active = walkingKm === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setWalkingKm(opt.value)}
                    className="py-2 px-3 rounded-xl text-xs font-mono-code border transition"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--border-strong)' : 'var(--border-subtle)',
                      color: active ? 'var(--accent)' : 'var(--text-secondary)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Electric Bike Toggle (Yes / No only) */}
          <div
            className="flex items-center justify-between rounded-xl p-4 border"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-3">
              <Bike className="w-5 h-5" style={{ color: 'var(--accent)' }} />
              <div>
                <p className="font-medium text-sm">Electric Bike Used Today?</p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Commuting to university or local travel
                </p>
              </div>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setBikeUsed(true)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-mono-code border"
                style={{
                  backgroundColor: bikeUsed ? 'var(--accent-soft)' : 'transparent',
                  borderColor: bikeUsed ? 'var(--border-strong)' : 'var(--border-subtle)',
                  color: bikeUsed ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                Yes
              </button>
              <button
                type="button"
                onClick={() => setBikeUsed(false)}
                className="px-3.5 py-1.5 rounded-lg text-xs font-mono-code border"
                style={{
                  backgroundColor: !bikeUsed ? 'var(--accent-soft)' : 'transparent',
                  borderColor: !bikeUsed ? 'var(--border-strong)' : 'var(--border-subtle)',
                  color: !bikeUsed ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                No
              </button>
            </div>
          </div>

          {/* Workout Logger */}
          <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-mono-code uppercase flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
                <Dumbbell className="w-4 h-4" style={{ color: 'var(--accent)' }} />
                Workout Record
              </span>
              <button
                type="button"
                onClick={() => setWorkoutCompleted((v) => !v)}
                className="text-xs font-mono-code px-3 py-1 rounded-full border inline-flex items-center gap-1.5"
                style={{
                  backgroundColor: workoutCompleted ? 'var(--accent-soft)' : 'transparent',
                  borderColor: workoutCompleted ? 'var(--border-strong)' : 'var(--border-subtle)',
                  color: workoutCompleted ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {workoutCompleted ? 'Workout Completed' : 'Mark Workout Done'}
              </button>
            </div>

            {/* Quick Presets matching user's real routine */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => addPreset('Push-ups', 2, 20)}
                className="btn-ghost text-xs"
              >
                + Push-ups (2 × 20)
              </button>
              <button
                type="button"
                onClick={() => addPreset('Biceps Curls', 2, 20, 6)}
                className="btn-ghost text-xs"
              >
                + Biceps Curls (2 × 20 · 6 kg)
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <input value={exName} onChange={(e) => setExName(e.target.value)} placeholder="Exercise" className="input-field text-xs col-span-2" />
              <input type="number" min={1} value={exSets} onChange={(e) => setExSets(e.target.value)} placeholder="Sets" className="input-field text-xs font-mono-code" />
              <input type="number" min={1} value={exReps} onChange={(e) => setExReps(e.target.value)} placeholder="Reps" className="input-field text-xs font-mono-code" />
              <div className="flex gap-1">
                <input type="number" step="0.5" value={exWeight} onChange={(e) => setExWeight(e.target.value)} placeholder="kg" className="input-field text-xs font-mono-code" />
                <button type="button" onClick={addCustomExercise} className="btn-ghost px-2.5 shrink-0" title="Add exercise">
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {exercises.length > 0 && (
              <div className="space-y-1.5">
                {exercises.map((ex) => (
                  <div
                    key={ex.id}
                    className="flex items-center justify-between px-3 py-2 rounded-lg border text-xs"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    <span>
                      <strong>{ex.name}</strong> · {ex.sets} × {ex.reps}
                      {ex.weightKg ? ` @ ${ex.weightKg} kg` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={() => setExercises((prev) => prev.filter((x) => x.id !== ex.id))}
                      className="p-1 opacity-70 hover:opacity-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional notes (energy, recovery, route)..."
            className="input-field text-xs"
          />

          <button type="button" onClick={handleSave} className="btn-primary">
            <Save className="w-4 h-4" /> Save Activity Log
          </button>
        </div>

        {/* Historical Activity Log */}
        <div className="surface-card rounded-2xl p-5 space-y-3 h-fit">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4" style={{ color: 'var(--accent)' }} />
            <h3 className="font-display text-lg font-semibold">Activity History ({history.length})</h3>
          </div>
          {history.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Your daily walking, e-bike, and workout logs will appear here.
            </p>
          ) : (
            <div className="space-y-2 max-h-[540px] overflow-y-auto pr-1">
              {history.map((l) => (
                <button
                  key={l.date}
                  type="button"
                  onClick={() => setSelectedDate(l.date)}
                  className="w-full text-left p-3 rounded-xl border transition space-y-1"
                  style={{
                    backgroundColor: l.date === selectedDate ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    borderColor: l.date === selectedDate ? 'var(--border-strong)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="flex items-center justify-between text-xs font-mono-code">
                    <span>{formatDisplayDate(l.date)}</span>
                    {l.workoutCompleted && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
                        WORKOUT
                      </span>
                    )}
                  </div>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {l.walkingKm === 8 ? '8+ km' : `${l.walkingKm} km`} walked · E-bike: {l.bikeUsed ? 'Yes' : 'No'}
                  </p>
                  {l.exercises.length > 0 && (
                    <p className="text-[11px] font-mono-code truncate" style={{ color: 'var(--text-muted)' }}>
                      {l.exercises.map((e) => `${e.name} ${e.sets}×${e.reps}`).join(' · ')}
                    </p>
                  )}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
