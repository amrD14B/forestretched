import { useEffect, useMemo, useState } from 'react';
import { BookOpen, Flame, Footprints, ImagePlus, Images, Target, Wallet, Trophy, Sunrise, Moon, Sun } from 'lucide-react';
import { HeroBanner } from './HeroBanner';
import type { PlanDay } from '../utils/smartPlan';
import { ensurePlanDay, previousDate } from '../utils/smartPlan';
import { failedTasks } from '../utils/penalty';
import { todayIsoLocal } from '../utils/quests';
import { listPhotos, type VaultPhoto } from '../utils/photoVault';
import {
  BUDGET_DEADLINE,
  DEFAULT_REWARDS,
  DEFAULT_SPEND,
  EMERGENCY_RESERVE,
  dailyBurn,
  forecastBudget,
} from '../utils/budget';
import './OverviewPlanPanel.css';

interface OverviewPlanPanelProps {
  planHistory: Record<string, PlanDay>;
  balance: number;
  onOpen: () => void;
}

const WEEKDAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const TILE_COUNT = 6;

function completionOf(day: PlanDay): number {
  const all = [...day.rollover, ...day.blocks];
  if (all.length === 0) return 0;
  const done = new Set(day.completedIds);
  return Math.round((all.filter((b) => done.has(b.id)).length / all.length) * 100);
}

function weekdayOf(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return WEEKDAY[new Date(y, m - 1, d).getDay()];
}

export function OverviewPlanPanel({ planHistory, balance, onOpen }: OverviewPlanPanelProps) {
  const today = todayIsoLocal();
  const todayDay = ensurePlanDay(planHistory, today, undefined, []);
  const percent = completionOf(todayDay);
  const atRisk = failedTasks(todayDay).length;

  const week = useMemo(() => {
    const out: { date: string; value: number | null }[] = [];
    let date = today;
    for (let i = 0; i < 7; i++) {
      const record = date === today ? todayDay : planHistory[date];
      out.unshift({ date, value: record ? completionOf(record) : null });
      date = previousDate(date);
    }
    return out;
  }, [planHistory, today, todayDay]);

  const money = useMemo(
    () =>
      forecastBudget({
        balance,
        today,
        deadline: BUDGET_DEADLINE,
        assumptions: DEFAULT_SPEND,
        rewards: DEFAULT_REWARDS,
        reserve: EMERGENCY_RESERVE,
      }),
    [balance, today],
  );

  const [photos, setPhotos] = useState<VaultPhoto[]>([]);
  const [thumbs, setThumbs] = useState<{ id: string; url: string }[]>([]);
  useEffect(() => {
    let alive = true;
    listPhotos()
      .then((all) => {
        if (alive) setPhotos(all.slice(-TILE_COUNT));
      })
      .catch(() => {
        if (alive) setPhotos([]);
      });
    return () => {
      alive = false;
    };
  }, []);
  useEffect(() => {
    const made = photos.map((p) => ({ id: p.id, url: URL.createObjectURL(p.blob) }));
    setThumbs(made);
    return () => made.forEach((m) => URL.revokeObjectURL(m.url));
  }, [photos]);

  const R = 46;
  const C = 2 * Math.PI * R;
  const barW = 14;
  const barGap = 8;
  const chartH = 80;

  // Balance line: savings only, and with both rewards bought now.
  const days = Math.max(1, money.daysLeft);
  const burn = dailyBurn(DEFAULT_SPEND);
  const rewardTotal = DEFAULT_REWARDS.reduce((s, r) => s + r.cost, 0);
  const steps = 40;
  const pathPoints = (offset: number) =>
    Array.from({ length: steps + 1 }, (_, i) => {
      const d = Math.round((i / steps) * days);
      return { x: (d / days) * 300, value: balance - burn * d - offset };
    });
  const savings = pathPoints(0);
  const withRewards = pathPoints(rewardTotal);
  const allValues = [...savings, ...withRewards].map((p) => p.value).concat([EMERGENCY_RESERVE, 0]);
  const yMax = Math.max(...allValues);
  const yMin = Math.min(...allValues);
  const toY = (v: number) => 110 - ((v - yMin) / (yMax - yMin || 1)) * 100;
  const toPath = (pts: { x: number; value: number }[]) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${toY(p.value).toFixed(1)}`).join(' ');

  const tiles = Array.from({ length: TILE_COUNT }, (_, i) => thumbs[i] ?? null);

  const studyDone = todayDay.blocks.filter((b) => b.kind === 'study' && new Set(todayDay.completedIds).has(b.id)).length;
  const hour = new Date().getHours();
  const phase = hour < 6 || hour >= 19 ? 'night' : 'day';

  return (
    <section className="op-root" aria-label="Overview">
      <HeroBanner variant={phase} />

      <ul className="op-chips" aria-label="Today at a glance">
        <li><Sunrise size={18} aria-hidden="true" /><strong>{percent}%</strong></li>
        <li><BookOpen size={18} aria-hidden="true" /><strong>{studyDone}</strong></li>
        <li><Footprints size={18} aria-hidden="true" /><strong>{todayDay.blocks.filter((b) => b.kind === 'walk').length}</strong></li>
        <li className={atRisk > 0 ? 'op-chip-risk' : ''}><Flame size={18} aria-hidden="true" /><strong>{atRisk}</strong></li>
        <li className={money.shortfall > 0 ? 'op-chip-risk' : ''}><Wallet size={18} aria-hidden="true" /><strong>{money.shortfall > 0 ? '!' : '✓'}</strong></li>
        <li>{phase === 'day' ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}<strong>{photos.length}</strong></li>
        <li><Trophy size={18} aria-hidden="true" /><strong>{week.filter((d) => (d.value ?? 0) >= 80).length}</strong></li>
      </ul>

      <div className="op-grid">
        <button type="button" className="op-card op-ring-card" onClick={onOpen} aria-label="Open Command Center">
          <svg viewBox="0 0 120 120" className="op-ring" aria-hidden="true">
            <circle cx="60" cy="60" r={R} className="op-ring-track" />
            <circle cx="60" cy="60" r={R} className="op-ring-value" strokeDasharray={C} strokeDashoffset={C * (1 - percent / 100)} />
          </svg>
          <span className="op-big">{percent}%</span>
          <Target className="op-corner" size={16} aria-hidden="true" />
          {atRisk > 0 && (
            <span className="op-pill">
              <Flame size={12} aria-hidden="true" /> {atRisk}
            </span>
          )}
        </button>

        <div className="op-card">
          <svg viewBox={`0 0 ${week.length * (barW + barGap)} ${chartH + 16}`} className="op-bars" role="img" aria-label="Last 7 days">
            {week.map((d, i) => {
              const x = i * (barW + barGap);
              const h = d.value === null ? 0 : (d.value / 100) * chartH;
              return (
                <g key={d.date}>
                  <rect x={x} y={chartH - h} width={barW} height={Math.max(h, d.value === null ? 0 : 2)} className="op-bar" rx="2" />
                  {d.value === null && <line x1={x} x2={x + barW} y1={chartH} y2={chartH} className="op-bar-stub" />}
                  <text x={x + barW / 2} y={chartH + 13} className="op-day">{weekdayOf(d.date)}</text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="op-card">
          <svg viewBox="0 0 300 120" className="op-line" role="img" aria-label="Balance until March 31">
            <line x1="0" x2="300" y1={toY(EMERGENCY_RESERVE)} y2={toY(EMERGENCY_RESERVE)} className="op-reserve" />
            <line x1="0" x2="300" y1={toY(0)} y2={toY(0)} className="op-zero" />
            <path d={toPath(withRewards)} className="op-line-rewards" />
            <path d={toPath(savings)} className="op-line-savings" />
          </svg>
          <div className="op-legend">
            <Wallet size={16} aria-hidden="true" />
            <span className={money.shortfall > 0 ? 'op-end op-end-bad' : 'op-end'}>
              {money.shortfall > 0 ? `−¥${money.shortfall.toFixed(0)}` : '✓'}
            </span>
          </div>
        </div>

        <div className="op-card op-photo-card">
          <ul className="op-tiles">
            {tiles.map((t, i) =>
              t ? (
                <li key={t.id}>
                  <img src={t.url} alt="" loading="lazy" />
                </li>
              ) : (
                <li key={`slot-${i}`} className="op-slot" aria-hidden="true">
                  <ImagePlus size={20} />
                </li>
              ),
            )}
          </ul>
          <button type="button" className="op-photo-btn" onClick={onOpen} aria-label="Add photos">
            <Images size={16} aria-hidden="true" />
            <span>{photos.length}</span>
          </button>
        </div>
      </div>
    </section>
  );
}
