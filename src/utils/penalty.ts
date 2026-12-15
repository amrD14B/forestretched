/**
 * Penalty rules for the Smart Daily Plan. Pure functions only.
 *
 * A planned block that is not cleared by midnight counts as one failed task.
 * Each failed task moves one vault photo to the recovery vault.
 * Routine and wind-down blocks never count.
 */

import type { PlanBlock, PlanBlockKind, PlanDay } from './smartPlan';

const NEVER_PENALIZED: ReadonlySet<PlanBlockKind> = new Set<PlanBlockKind>(['routine', 'wind-down']);

/** Warning window before midnight, in minutes. */
export const MIDNIGHT_WARNING_MINUTES = 60;

/** Planned blocks (not rollover copies) that were not cleared. */
export function failedTasks(day: PlanDay): PlanBlock[] {
  const done = new Set(day.completedIds);
  return day.blocks.filter((b) => !NEVER_PENALIZED.has(b.kind) && !done.has(b.id));
}

/** Minutes from `now` until the next local midnight. */
export function minutesUntilMidnight(now: Date): number {
  return 24 * 60 - (now.getHours() * 60 + now.getMinutes());
}

/** Newest stored plan day strictly before `date`, if any. */
export function previousPlanDay(history: Record<string, PlanDay>, date: string): PlanDay | undefined {
  const earlier = Object.keys(history).filter((d) => d < date).sort();
  return earlier.length > 0 ? history[earlier[earlier.length - 1]] : undefined;
}
