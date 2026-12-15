import type { AcademicSubject } from '../types';

/**
 * Smart Daily Plan — step 2 (syllabus-aware study blocks).
 *
 * Pure, dependency-free generator for a time-blocked daily schedule.
 * Same date + same config always yields the same plan (so reloads are stable),
 * but different dates yield different activity choices (so tasks change daily).
 *
 * Not wired into the UI yet. Later steps will add: syllabus-aware study picks,
 * rollover of missed tasks, weather-aware outdoor blocks, and penalties.
 */

export type PlanDifficulty = 'Normal' | 'Hard' | 'Hardcore';

export type PlanBlockKind = 'routine' | 'study' | 'walk' | 'workout' | 'growth' | 'revision' | 'wind-down';

export interface PlannerConfig {
  /** Local wake-up time, "HH:MM" (24h). */
  wakeTime: string;
  /** Local sleep time, "HH:MM" (24h). "00:00" means midnight at the end of the day. */
  sleepTime: string;
  /** Total focused study minutes per day, expressed in hours. */
  dailyStudyTargetHours: number;
  difficulty: PlanDifficulty;
}

export interface PlanBlock {
  id: string;
  kind: PlanBlockKind;
  title: string;
  description: string;
  /** Start time in minutes from midnight of the plan date (may exceed 1440 only if sleep is after midnight). */
  startMinute: number;
  durationMinutes: number;
  /** Subject name for study blocks. */
  subject?: string;
  /** Chapter to work on for study blocks, when the syllabus provides one. */
  chapterTitle?: string;
  /** Date (YYYY-MM-DD) this task was carried over from, for rollover items. */
  rolledOverFrom?: string;
}

/** Everything the app stores for one day's plan. */
export interface PlanDay {
  date: string;
  /** Today's generated timeline. */
  blocks: PlanBlock[];
  /** Unfinished tasks carried over from the previous day (shown separately). */
  rollover: PlanBlock[];
  /** Ids of cleared blocks (from both lists). */
  completedIds: string[];
  /** Set once this day's penalty has been applied, so it never runs twice. */
  penaltyApplied?: boolean;
  /** Photos actually moved to recovery for this day's failures. */
  penaltyPhotos?: number;
}

/** One study target per subject: its next unfinished chapter (null = milestone, nothing left). */
export interface StudyTarget {
  subjectName: string;
  chapterTitle: string | null;
}

export const DEFAULT_PLANNER_CONFIG: PlannerConfig = {
  wakeTime: '10:30',
  sleepTime: '00:00',
  dailyStudyTargetHours: 7,
  difficulty: 'Hardcore',
};

const STUDY_CHUNK_MINUTES = 90;
const MORNING_ROUTINE_MINUTES = 15;
const WIND_DOWN_MINUTES = 20;
const MIN_FLEX_BLOCK_MINUTES = 30;

const DIFFICULTY_MULTIPLIER: Record<PlanDifficulty, number> = {
  Normal: 1,
  Hard: 1.25,
  Hardcore: 1.5,
};

/** Activity pool. Rotated per day by a seeded picker so the schedule changes daily. */
const ACTIVITY_POOL: ReadonlyArray<{ kind: PlanBlockKind; title: string; description: string; baseMinutes: number }> = [
  { kind: 'walk', title: 'Outdoor walk', description: 'Walk at a steady pace. Check the weather before you leave.', baseMinutes: 30 },
  { kind: 'workout', title: 'Bodyweight circuit', description: '3 rounds: push-ups, squats, plank, lunges.', baseMinutes: 25 },
  { kind: 'walk', title: 'Hill walk', description: 'Take a route with inclines to raise your heart rate.', baseMinutes: 40 },
  { kind: 'workout', title: 'Core and mobility', description: 'Core series followed by 5 minutes of stretching.', baseMinutes: 20 },
  { kind: 'growth', title: 'Coding exercise', description: 'Solve one small Java problem without looking up the answer first.', baseMinutes: 30 },
  { kind: 'growth', title: 'Reading block', description: 'Read a chapter from a book or article unrelated to your exams.', baseMinutes: 30 },
];

const REVISION_POOL: ReadonlyArray<{ title: string; description: string }> = [
  { title: 'Spaced review', description: 'Revisit notes from 1, 3, 7 or 14 days ago. Write three recall questions.' },
  { title: 'Practice problems', description: 'Solve practice exercises from the chapter you studied most recently.' },
  { title: 'Summary writing', description: 'Write a one-page summary of today\'s study without looking at your notes.' },
];

/* ---------------- helpers ---------------- */

export function parseTimeToMinutes(time: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) throw new Error(`Invalid time "${time}". Expected HH:MM.`);
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 24 || minutes > 59 || (hours === 24 && minutes !== 0)) {
    throw new Error(`Time out of range: "${time}".`);
  }
  return hours * 60 + minutes;
}

export function formatMinutes(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** Sleep at or before wake means the sleep time is on the following day. */
export function awakeWindowMinutes(config: PlannerConfig): { startMinute: number; endMinute: number } {
  const startMinute = parseTimeToMinutes(config.wakeTime);
  let endMinute = parseTimeToMinutes(config.sleepTime);
  if (endMinute === 0) endMinute = 24 * 60; // 00:00 means midnight at the end of the day
  if (endMinute <= startMinute) endMinute += 24 * 60;
  return { startMinute, endMinute };
}

/** FNV-1a string hash → unsigned 32-bit seed. */
function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32 — small deterministic PRNG. */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickOne<T>(items: ReadonlyArray<T>, rng: () => number): T {
  return items[Math.floor(rng() * items.length)];
}

/** Split a total into chunks of at most `chunk` minutes, e.g. 420 → [90, 90, 90, 90, 60]. */
function splitIntoChunks(total: number, chunk: number): number[] {
  const parts: number[] = [];
  let remaining = total;
  while (remaining > 0) {
    const size = Math.min(chunk, remaining);
    parts.push(size);
    remaining -= size;
  }
  return parts;
}

/**
 * Pick the next unfinished chapter for each subject, in syllabus order.
 * Subjects whose chapters are all completed get chapterTitle: null.
 */
export function getStudyTargets(subjects: AcademicSubject[], maxSubjects = 3): StudyTarget[] {
  return subjects.slice(0, maxSubjects).map((subject) => {
    const next = subject.chapters.find((chapter) => chapter.status !== 'completed');
    return { subjectName: subject.name, chapterTitle: next ? next.title : null };
  });
}

/* ---------------- rollover & history ---------------- */

const ROLLOVER_MAX = 3;
const NEVER_ROLLS: ReadonlySet<PlanBlockKind> = new Set<PlanBlockKind>(['routine', 'wind-down']);
const HISTORY_KEEP_DAYS = 14;

/** Previous calendar day as YYYY-MM-DD (local-date arithmetic, no timezone shift). */
export function previousDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d - 1));
  return date.toISOString().slice(0, 10);
}

/** Unfinished, rollable blocks from the previous day, capped so the list stays readable. */
export function buildRollover(previous: PlanDay | undefined, today: string, max: number = ROLLOVER_MAX): PlanBlock[] {
  if (!previous) return [];
  const done = new Set(previous.completedIds);
  return previous.blocks
    .filter((b) => !NEVER_ROLLS.has(b.kind) && !done.has(b.id))
    .slice(0, max)
    .map((b, index) => ({
      ...b,
      id: `roll_${today}_${index + 1}`,
      rolledOverFrom: previous.date,
    }));
}

/** Newest stored day strictly before `date`, if any. */
function findPreviousDay(history: Record<string, PlanDay>, date: string): PlanDay | undefined {
  const earlier = Object.keys(history).filter((d) => d < date).sort();
  return earlier.length > 0 ? history[earlier[earlier.length - 1]] : undefined;
}

/** Returns the stored plan for `date`, or builds it (with rollover) without saving. Pure. */
export function ensurePlanDay(
  history: Record<string, PlanDay>,
  date: string,
  config: PlannerConfig = DEFAULT_PLANNER_CONFIG,
  targets: StudyTarget[] = [],
): PlanDay {
  const existing = history[date];
  if (existing) return existing;
  return {
    date,
    blocks: generateSmartDailyPlan(date, config, targets),
    rollover: buildRollover(findPreviousDay(history, date), date),
    completedIds: [],
  };
}

/** Keeps only the most recent HISTORY_KEEP_DAYS entries, always keeping `today`. */
export function prunePlanHistory(history: Record<string, PlanDay>, today: string): Record<string, PlanDay> {
  const keys = Object.keys(history).sort();
  const kept = keys.slice(-HISTORY_KEEP_DAYS);
  if (!kept.includes(today) && history[today]) kept.push(today);
  const result: Record<string, PlanDay> = {};
  for (const key of kept) result[key] = history[key];
  return result;
}

/* ---------------- generator ---------------- */

/**
 * Generate a time-blocked plan for one date.
 * @param date ISO date "YYYY-MM-DD" (local). Drives the daily variation.
 * @param config Wake/sleep times, study target and difficulty.
 * @param targets Study targets (from getStudyTargets) to rotate through for study blocks.
 */
export function generateSmartDailyPlan(
  date: string,
  config: PlannerConfig = DEFAULT_PLANNER_CONFIG,
  targets: StudyTarget[] = [],
): PlanBlock[] {
  const rng = createRng(hashString(`${date}|${config.difficulty}`));
  const multiplier = DIFFICULTY_MULTIPLIER[config.difficulty];
  const { startMinute, endMinute } = awakeWindowMinutes(config);
  const blocks: PlanBlock[] = [];
  const studyList: StudyTarget[] =
    targets.length > 0 ? targets : [{ subjectName: 'General study', chapterTitle: null }];
  let subjectIndex = Math.floor(rng() * studyList.length);

  const push = (block: Omit<PlanBlock, 'id'>) => {
    blocks.push({ ...block, id: `plan_${date}_${blocks.length + 1}` });
  };

  let cursor = startMinute;
  const windDownStart = Math.max(cursor, endMinute - WIND_DOWN_MINUTES);

  // 1. Morning routine
  push({
    kind: 'routine',
    title: 'Morning reset',
    description: 'Water, light stretch and check today\'s plan.',
    startMinute: cursor,
    durationMinutes: MORNING_ROUTINE_MINUTES,
  });
  cursor += MORNING_ROUTINE_MINUTES;

  // 2. Study chunks, separated by one activity break each
  const studyChunks = splitIntoChunks(Math.round(config.dailyStudyTargetHours * 60), STUDY_CHUNK_MINUTES);
  studyChunks.forEach((chunk, index) => {
    if (cursor + chunk > windDownStart) return; // never run into wind-down
    const target = studyList[subjectIndex % studyList.length];
    subjectIndex++;
    const chapter = target.chapterTitle;
    push({
      kind: 'study',
      title: chapter ? `${target.subjectName}: ${chapter}` : `Milestone: ${target.subjectName}`,
      description: chapter
        ? `Work through "${chapter}" for ${chunk} min. Record what you learned.`
        : `Complete one ${target.subjectName} milestone for ${chunk} min. Record what you learned.`,
      startMinute: cursor,
      durationMinutes: chunk,
      subject: target.subjectName,
      chapterTitle: chapter ?? undefined,
    });
    cursor += chunk;

    const isLast = index === studyChunks.length - 1;
    if (!isLast) {
      const activity = pickOne(ACTIVITY_POOL, rng);
      const duration = Math.round(activity.baseMinutes * multiplier);
      if (cursor + duration <= windDownStart) {
        push({
          kind: activity.kind,
          title: activity.title,
          description: activity.description,
          startMinute: cursor,
          durationMinutes: duration,
        });
        cursor += duration;
      }
    }
  });

  // 3. Fill remaining free time before wind-down with activity and revision blocks
  while (windDownStart - cursor >= MIN_FLEX_BLOCK_MINUTES) {
    const room = windDownStart - cursor;
    const useRevision = rng() < 0.5;
    if (useRevision) {
      const revision = pickOne(REVISION_POOL, rng);
      const duration = Math.min(room, Math.round(45 * multiplier));
      push({
        kind: 'revision',
        title: revision.title,
        description: revision.description,
        startMinute: cursor,
        durationMinutes: duration,
      });
      cursor += duration;
    } else {
      const activity = pickOne(ACTIVITY_POOL, rng);
      const duration = Math.min(room, Math.round(activity.baseMinutes * multiplier));
      push({
        kind: activity.kind,
        title: activity.title,
        description: activity.description,
        startMinute: cursor,
        durationMinutes: duration,
      });
      cursor += duration;
    }
  }

  // 4. Wind-down at the end of the day
  if (endMinute - windDownStart > 0) {
    push({
      kind: 'wind-down',
      title: 'Evening review',
      description: 'Record today\'s journal entry, log expenses and set tomorrow\'s first task.',
      startMinute: windDownStart,
      durationMinutes: endMinute - windDownStart,
    });
  }

  return blocks;
}

export interface PlanSummary {
  totalStudyMinutes: number;
  studyTargetMinutes: number;
  activityMinutes: number;
  blockCount: number;
}

export function summarizePlan(blocks: PlanBlock[], config: PlannerConfig = DEFAULT_PLANNER_CONFIG): PlanSummary {
  const totalStudyMinutes = blocks
    .filter((b) => b.kind === 'study')
    .reduce((sum, b) => sum + b.durationMinutes, 0);
  const activityMinutes = blocks
    .filter((b) => b.kind === 'walk' || b.kind === 'workout' || b.kind === 'growth')
    .reduce((sum, b) => sum + b.durationMinutes, 0);
  return {
    totalStudyMinutes,
    studyTargetMinutes: Math.round(config.dailyStudyTargetHours * 60),
    activityMinutes,
    blockCount: blocks.length,
  };
}
