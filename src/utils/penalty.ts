/**
 * Combined penalty rules for the legacy Plan Vault and Smart Daily Plan.
 * Pure functions only. Original user files are never touched.
 */
import type { PenaltyEntry, PlanState } from '../types';
import type { PlanBlock, PlanBlockKind, PlanDay } from './smartPlan';
import { hash32, rng } from './game';
import { addDaysIso, diffDays, missedRequired } from './plan';

const NO_PLAN_LOOKBACK = 3;
const MAX_LOOKBACK = 7;
const NEVER_PENALIZED: ReadonlySet<PlanBlockKind> = new Set<PlanBlockKind>(['routine', 'wind-down']);
export const MIDNIGHT_WARNING_MINUTES = 60;

export function datesToJudge(plan: PlanState, today: string): string[] {
  const out: string[] = [];
  const start = addDaysIso(today, -MAX_LOOKBACK);
  for (let d = start; d < today; d = addDaysIso(d, 1)) {
    if (plan.processedDates.includes(d)) continue;
    if (plan.days[d] || (plan.penaltyArmed && plan.penaltyArmedOn && d > plan.penaltyArmedOn)) out.push(d);
  }
  return out;
}

export function needsJudgement(plan: PlanState, today: string): boolean {
  if (plan.disarmRequestedOn && plan.disarmRequestedOn < today) return true;
  return datesToJudge(plan, today).length > 0;
}

export function judgePenalties(plan: PlanState, today: string, photoIds: string[]): PlanState | null {
  const dates = datesToJudge(plan, today);
  const disarm = !!plan.disarmRequestedOn && plan.disarmRequestedOn < today;
  if (dates.length === 0 && !disarm) return null;
  const pending = [...plan.pendingDeletions];
  const log: PenaltyEntry[] = [...plan.penaltyLog];
  const processed = [...plan.processedDates];

  for (const date of dates) {
    processed.push(date);
    const armedForDay = plan.penaltyArmed && !!plan.penaltyArmedOn && date > plan.penaltyArmedOn;
    const hasPlan = !!plan.days[date];
    let missed = hasPlan ? missedRequired(plan, date) : [];
    if (!hasPlan) {
      if (!armedForDay || diffDays(date, today) > NO_PLAN_LOOKBACK) continue;
      missed = ['Plan was never opened that day'];
    }
    if (missed.length === 0) continue;
    if (!armedForDay) {
      log.push({ date, missed, deleted: 0, note: 'Penalty was not armed' });
      continue;
    }
    const want = Math.min(missed.length * plan.settings.penaltyPerMiss, plan.settings.penaltyDailyCap);
    const pool = photoIds.filter((id) => !pending.includes(id));
    const random = rng(hash32(`penalty:${date}`));
    const chosen: string[] = [];
    while (chosen.length < want && pool.length > 0) {
      chosen.push(pool.splice(Math.floor(random() * pool.length), 1)[0]);
    }
    pending.push(...chosen);
    log.push({ date, missed, deleted: chosen.length, note: chosen.length < want ? 'Vault ran out of photos' : undefined });
  }

  return {
    ...plan,
    processedDates: processed.slice(-90),
    penaltyLog: log.slice(-60),
    pendingDeletions: pending,
    penaltyArmed: disarm ? false : plan.penaltyArmed,
    disarmRequestedOn: disarm ? undefined : plan.disarmRequestedOn,
  };
}

export function failedTasks(day: PlanDay): PlanBlock[] {
  const done = new Set(day.completedIds);
  return day.blocks.filter((block) => !NEVER_PENALIZED.has(block.kind) && !done.has(block.id));
}

export function minutesUntilMidnight(now: Date): number {
  return 24 * 60 - (now.getHours() * 60 + now.getMinutes());
}

export function previousPlanDay(history: Record<string, PlanDay>, date: string): PlanDay | undefined {
  const earlier = Object.keys(history).filter((day) => day < date).sort();
  return earlier.length ? history[earlier[earlier.length - 1]] : undefined;
}
