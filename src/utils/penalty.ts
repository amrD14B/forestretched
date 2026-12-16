import type { PenaltyEntry, PlanState } from '../types';
import { hash32, rng } from './game';
import { addDaysIso, diffDays, missedRequired } from './plan';

/**
 * Midnight judgement for the Smart Daily Plan.
 *
 * Rules (all visible to the user in the Vault tab):
 *  - Only days AFTER the day the penalty was armed are judged, so the first
 *    judgement is the night after arming.
 *  - A day is judged once it is over. Each missed must-do task costs
 *    `penaltyPerMiss` photos, up to `penaltyDailyCap` per day.
 *  - Skipping a whole day without ever opening the plan counts as one miss
 *    (only the last 3 days are judged, so a short offline stretch cannot
 *    wipe the vault).
 *  - Disarming takes effect after the next midnight judgement.
 *  - Only the app's own copies are deleted. Original files are never touched.
 */

const NO_PLAN_LOOKBACK = 3;
const MAX_LOOKBACK = 7;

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

  for (const d of dates) {
    processed.push(d);
    const armedForDay = plan.penaltyArmed && !!plan.penaltyArmedOn && d > plan.penaltyArmedOn;
    const hasPlan = !!plan.days[d];
    let missed = hasPlan ? missedRequired(plan, d) : [];
    if (!hasPlan) {
      if (!armedForDay || diffDays(d, today) > NO_PLAN_LOOKBACK) continue;
      missed = ['Plan was never opened that day'];
    }
    if (missed.length === 0) continue;
    if (!armedForDay) {
      log.push({ date: d, missed, deleted: 0, note: 'Penalty was not armed' });
      continue;
    }
    const want = Math.min(missed.length * plan.settings.penaltyPerMiss, plan.settings.penaltyDailyCap);
    const pool = photoIds.filter((id) => !pending.includes(id));
    const r = rng(hash32(`penalty:${d}`));
    const chosen: string[] = [];
    while (chosen.length < want && pool.length > 0) {
      chosen.push(pool.splice(Math.floor(r() * pool.length), 1)[0]);
    }
    pending.push(...chosen);
    log.push({
      date: d,
      missed,
      deleted: chosen.length,
      note: chosen.length < want ? 'Vault ran out of photos' : undefined,
    });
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
