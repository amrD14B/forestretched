import { useEffect, useMemo, useRef, useState } from 'react';
import type { AcademicSubject, ToastMessage } from '../types';
import {
  DEFAULT_PLANNER_CONFIG,
  awakeWindowMinutes,
  ensurePlanDay,
  formatMinutes,
  getStudyTargets,
  prunePlanHistory,
  type PlanBlock,
  type PlanBlockKind,
  type PlanDay,
} from '../utils/smartPlan';
import { todayIsoLocal } from '../utils/quests';
import { WeatherStrip } from './WeatherStrip';
import { HeroBanner } from './HeroBanner';
import { Calendar } from 'lucide-react';
import { BookOpen, Check, Circle, Dumbbell, Footprints, Lightbulb, Moon, Repeat, Sunrise, Flame, AlertTriangle } from 'lucide-react';
import { MoneyForecast } from './MoneyForecast';
import { PhotoVault } from './PhotoVault';
import { movePhotosToRecovery } from '../utils/photoVault';
import { failedTasks, previousPlanDay } from '../utils/penalty';
import './SmartPlanModule.css';

interface SmartPlanModuleProps {
  balance: number;
  planHistory: Record<string, PlanDay>;
  subjects: AcademicSubject[];
  onUpdatePlanHistory: (next: Record<string, PlanDay>) => void;
  onNotify: (text: string, type?: ToastMessage['type']) => void;
}

const KIND_ICON: Record<PlanBlockKind, JSX.Element> = {
  routine: <Sunrise size={16} aria-hidden="true" />,
  study: <BookOpen size={16} aria-hidden="true" />,
  walk: <Footprints size={16} aria-hidden="true" />,
  workout: <Dumbbell size={16} aria-hidden="true" />,
  growth: <Lightbulb size={16} aria-hidden="true" />,
  revision: <Repeat size={16} aria-hidden="true" />,
  'wind-down': <Moon size={16} aria-hidden="true" />,
};

const ACTIVITY_KINDS: PlanBlockKind[] = ['walk', 'workout', 'growth'];
const RING_RADIUS = 54;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function currentMinute(): number {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function SmartPlanModule({ balance, planHistory, subjects, onUpdatePlanHistory, onNotify }: SmartPlanModuleProps) {
  const today = todayIsoLocal();
  const [nowMinute, setNowMinute] = useState<number>(() => currentMinute());

  useEffect(() => {
    const id = window.setInterval(() => setNowMinute(currentMinute()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const targets = useMemo(() => getStudyTargets(subjects), [subjects]);
  const day = planHistory[today] ?? ensurePlanDay(planHistory, today, DEFAULT_PLANNER_CONFIG, targets);

  // Persist today's plan the first time it is shown, and keep history short.
  useEffect(() => {
    if (planHistory[today]) return;
    onUpdatePlanHistory(prunePlanHistory({ ...planHistory, [today]: day }, today));
  }, [today, planHistory, day, onUpdatePlanHistory]);

  // Apply yesterday's penalty once. Refs guard against repeats and give async code the latest history.
  const historyRef = useRef(planHistory);
  historyRef.current = planHistory;
  const settledDays = useRef(new Set<string>());

  useEffect(() => {
    const prior = previousPlanDay(planHistory, today);
    if (!prior || prior.penaltyApplied || settledDays.current.has(prior.date)) return;
    settledDays.current.add(prior.date);
    const count = failedTasks(prior).length;
    movePhotosToRecovery(count)
      .then((moved) => {
        const latest = historyRef.current;
        const record = latest[prior.date] ?? prior;
        onUpdatePlanHistory({ ...latest, [prior.date]: { ...record, penaltyApplied: true, penaltyPhotos: moved } });
        if (moved > 0) onNotify(`${moved} photo(s) moved to the recovery vault for ${prior.date}`, 'info');
      })
      .catch(() => {
        // Nothing was moved (the transaction is atomic), so allow a retry on the next render.
        settledDays.current.delete(prior.date);
      });
  }, [today, planHistory, onUpdatePlanHistory, onNotify]);

  const doneSet = useMemo(() => new Set(day.completedIds), [day.completedIds]);
  const allBlocks = useMemo(() => [...day.rollover, ...day.blocks], [day.rollover, day.blocks]);
  const doneCount = allBlocks.filter((b) => doneSet.has(b.id)).length;
  const percent = allBlocks.length > 0 ? Math.round((doneCount / allBlocks.length) * 100) : 0;
  const ringOffset = RING_CIRCUMFERENCE * (1 - percent / 100);

  const plannedStudy = day.blocks.filter((b) => b.kind === 'study').reduce((s, b) => s + b.durationMinutes, 0);
  const studyDone = day.blocks
    .filter((b) => b.kind === 'study' && doneSet.has(b.id))
    .reduce((s, b) => s + b.durationMinutes, 0);
  const activityDone = day.blocks
    .filter((b) => ACTIVITY_KINDS.includes(b.kind) && doneSet.has(b.id))
    .reduce((s, b) => s + b.durationMinutes, 0);

  const awake = awakeWindowMinutes(DEFAULT_PLANNER_CONFIG);
  const rolloverFrom = day.rollover[0]?.rolledOverFrom;

  const toggle = (block: PlanBlock) => {
    const isDone = doneSet.has(block.id);
    const completedIds = isDone
      ? day.completedIds.filter((id) => id !== block.id)
      : [...day.completedIds, block.id];
    onUpdatePlanHistory({ ...planHistory, [today]: { ...day, completedIds } });
    if (!isDone) onNotify(`Quest cleared: ${block.title}`, 'success');
  };

  const renderBlock = (block: PlanBlock) => {
    const isDone = doneSet.has(block.id);
    const endMinute = block.startMinute + block.durationMinutes;
    const isNow = nowMinute >= block.startMinute && nowMinute < endMinute;
    return (
      <li key={block.id} className={`sp-block sp-kind-${block.kind}${isDone ? ' is-done' : ''}${isNow ? ' is-now' : ''}`}>
        <div className="sp-time">
          <span className="sp-time-start">{formatMinutes(block.startMinute)}</span>
          <span className="sp-time-end">{formatMinutes(endMinute)}</span>
        </div>
        <div className="sp-rail" aria-hidden="true">
          <span className="sp-node" />
        </div>
        <button type="button" className="sp-card" aria-pressed={isDone} aria-label={`${block.title}, ${formatDuration(block.durationMinutes)}`} onClick={() => toggle(block)}>
          <span className="sp-card-top">
            <span className="sp-tag">{KIND_ICON[block.kind]}</span>
            {isNow && !isDone && <Flame className="sp-live" size={14} aria-label="Now" />}
            <span className="sp-dur">{formatDuration(block.durationMinutes)}</span>
          </span>
          <span className="sp-title">{block.title}</span>
          <span className="sp-check">{isDone ? <Check size={16} aria-hidden="true" /> : <Circle size={16} aria-hidden="true" />}</span>
        </button>
      </li>
    );
  };

  return (
    <section className="sp-root" aria-label="Smart Daily Plan">
      <HeroBanner variant="day" />

      <header className="sp-header">
        <div>
          <p className="sp-kicker"><Calendar size={12} aria-hidden="true" /> {today}</p>
          <h2 className="sp-heading">COMMAND CENTER</h2>
        </div>
        <div className="sp-window">
          <span>{formatMinutes(awake.startMinute)} → {formatMinutes(awake.endMinute)}</span>
          <span className="sp-badge">{DEFAULT_PLANNER_CONFIG.difficulty.toUpperCase()}</span>
        </div>
      </header>

      <div className="sp-hero">
        <div className="sp-ring-wrap">
          <svg viewBox="0 0 128 128" className="sp-ring" aria-hidden="true">
            <circle cx="64" cy="64" r={RING_RADIUS} className="sp-ring-track" />
            <circle
              cx="64"
              cy="64"
              r={RING_RADIUS}
              className="sp-ring-value"
              strokeDasharray={RING_CIRCUMFERENCE}
              strokeDashoffset={ringOffset}
            />
          </svg>
          <div className="sp-ring-label">
            <strong>{percent}%</strong>
            <span>{doneCount}/{allBlocks.length}</span>
          </div>
        </div>

        <div className="sp-stats">
          <div className="sp-stat">
            <span className="sp-stat-label"><BookOpen size={14} aria-hidden="true" /></span>
            <strong>{formatDuration(studyDone)}</strong>
            <div className="sp-bar"><span style={{ width: `${plannedStudy ? Math.min(100, (studyDone / plannedStudy) * 100) : 0}%` }} /></div>
            <span className="sp-stat-foot">/ {formatDuration(plannedStudy)}</span>
          </div>
          <div className="sp-stat">
            <span className="sp-stat-label"><Footprints size={14} aria-hidden="true" /></span>
            <strong>{formatDuration(activityDone)}</strong>
          </div>
          <div className="sp-stat">
            <span className="sp-stat-label"><Repeat size={14} aria-hidden="true" /></span>
            <strong>{day.rollover.length}</strong>
            <span className="sp-stat-foot">from yesterday</span>
          </div>
        </div>
      </div>

      <div className="sp-panels">
        <WeatherStrip />
        <MoneyForecast balance={balance} />
      </div>

      <PhotoVault pendingFailures={failedTasks(day).length} onNotify={onNotify} />

      {day.rollover.length > 0 && (
        <div className="sp-rollover">
          <p className="sp-rollover-title"><AlertTriangle size={14} aria-hidden="true" /> {day.rollover.length}</p>
          <ul className="sp-rollover-list">{day.rollover.map((b) => renderBlock(b))}</ul>
        </div>
      )}

      <ol className="sp-timeline">{day.blocks.map((b) => renderBlock(b))}</ol>
    </section>
  );
}
