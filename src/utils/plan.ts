import type {
  ArchiveData,
  PlanDay,
  PlanSettings,
  PlanState,
  PlanTask,
  QuestItem,
  WalletTransaction,
} from '../types';
import { SYLLABUS, topicDoneDefault, type SyllabusSubject, type SyllabusTopic } from '../data/syllabus';
import { hash32, rng } from './game';
import { formatIsoDateLocal } from './quests';
import type { HourWeather } from './weather';

/* ==========================================================================
   SMART DAILY PLAN ENGINE
   Pure functions: the UI calls these and stores the results in archive.plan.
   ========================================================================== */

/* ---------- defaults ---------- */
export function defaultSettings(): PlanSettings {
  return {
    wake: '10:30',
    sleep: '00:00',
    studyHours: 7,
    foodCap: 17,
    penaltyScope: 'study',
    penaltyPerMiss: 1,
    penaltyDailyCap: 3,
    rewards: [
      { id: 'keyboard', name: 'Musical keyboard (purchase goal)', cost: 145, savedAmount: 0, targetDate: '2027-03-31' },
      { id: 'jacket', name: 'Leather jacket (purchase goal)', cost: 150, savedAmount: 0, targetDate: '2027-03-31' },
    ],
  };
}

export function defaultPlan(today: string): PlanState {
  return {
    startDate: today,
    settings: defaultSettings(),
    progress: {},
    doneOn: {},
    days: {},
    noSpendDays: [],
    penaltyArmed: false,
    processedDates: [],
    penaltyLog: [],
    pendingDeletions: [],
  };
}

export function getPlan(archive: ArchiveData, today: string): PlanState {
  const p = archive.plan;
  if (!p) return defaultPlan(today);
  const d = defaultPlan(today);
  return {
    ...d,
    ...p,
    settings: {
      ...d.settings,
      ...p.settings,
      wake: p.settings?.wake === '07:30' ? '10:30' : (p.settings?.wake ?? d.settings.wake),
      sleep: p.settings?.sleep === '23:30' ? '00:00' : (p.settings?.sleep ?? d.settings.sleep),
      studyHours: p.settings?.studyHours === 4 ? 7 : (p.settings?.studyHours ?? d.settings.studyHours),
      rewards: (p.settings?.rewards?.length ? p.settings.rewards : d.settings.rewards).map((r) => ({
        ...r,
        name: r.id === 'keyboard' && r.name === 'Musical keyboard' ? 'Musical keyboard (purchase goal)' :
          r.id === 'jacket' && r.name === 'Leather jacket' ? 'Leather jacket (purchase goal)' : r.name,
        savedAmount: Math.max(0, r.savedAmount ?? 0),
        targetDate: r.targetDate ?? '2027-03-31',
      })),
    },
    progress: p.progress ?? {},
    doneOn: p.doneOn ?? {},
    days: p.days ?? {},
    noSpendDays: p.noSpendDays ?? [],
    processedDates: p.processedDates ?? [],
    penaltyLog: p.penaltyLog ?? [],
    pendingDeletions: p.pendingDeletions ?? [],
  };
}

/* ---------- date + time helpers ---------- */
export function addDaysIso(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const c = new Date(y, m - 1, d);
  c.setDate(c.getDate() + n);
  return formatIsoDateLocal(c);
}

export function diffDays(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  return Math.round((new Date(by, bm - 1, bd).getTime() - new Date(ay, am - 1, ad).getTime()) / 86400000);
}

export function weekday(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).getDay(); // 0 = Sunday
}

export function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function fromMin(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

/* ---------- syllabus helpers ---------- */
export function topicDone(plan: PlanState, id: string): boolean {
  return plan.progress[id] ?? topicDoneDefault(id);
}

export function remainingTopics(plan: PlanState, subject: SyllabusSubject): SyllabusTopic[] {
  return subject.topics.filter((t) => !topicDone(plan, t.id));
}

export function subjectProgress(plan: PlanState): Array<{ subject: SyllabusSubject; done: number; total: number; pct: number }> {
  return SYLLABUS.map((subject) => {
    const total = subject.topics.length;
    const done = subject.topics.filter((t) => topicDone(plan, t.id)).length;
    return { subject, done, total, pct: total ? Math.round((done / total) * 100) : 0 };
  });
}

function findTopic(id: string): { subject: SyllabusSubject; topic: SyllabusTopic } | null {
  for (const subject of SYLLABUS) {
    const topic = subject.topics.find((t) => t.id === id);
    if (topic) return { subject, topic };
  }
  return null;
}

/* ---------- wallet helpers ---------- */
const FIXED_RX = /electric|recharge|phone|e-?bike/i;

function expensesOn(archive: ArchiveData, date: string): WalletTransaction[] {
  return archive.wallet.transactions.filter((t) => t.date === date && t.type === 'expense');
}

function anyTxOn(archive: ArchiveData, date: string): boolean {
  return archive.wallet.transactions.some((t) => t.date === date);
}

function lastTxMatching(archive: ArchiveData, rx: RegExp): string | null {
  let best: string | null = null;
  for (const t of archive.wallet.transactions) {
    if (t.type === 'expense' && rx.test(t.description) && (!best || t.date > best)) best = t.date;
  }
  return best;
}

export function foodSpent(archive: ArchiveData, date: string): number {
  return expensesOn(archive, date)
    .filter((t) => t.category === 'Food')
    .reduce((s, t) => s + t.amount, 0);
}

/* ==========================================================================
   DAY GENERATION
   ========================================================================== */
const BONUS_POOL: Array<{ title: string; detail: string; minutes: number }> = [
  { title: 'Teach it out loud', detail: 'Explain one thing you studied today out loud for 3 minutes, as if to a friend.', minutes: 10 },
  { title: '10-minute stretch', detail: 'Full-body stretch. Hold each position for 30 seconds.', minutes: 10 },
  { title: 'Water goal', detail: 'Drink 2 litres of water today. Keep a bottle on your desk.', minutes: 5 },
  { title: 'Clean your desk', detail: 'Clear and wipe your study space so tomorrow starts clean.', minutes: 10 },
  { title: 'Walk after a meal', detail: 'A 10-minute walk after lunch or dinner.', minutes: 10 },
  { title: 'Plan tomorrow', detail: 'Write the 3 things that matter most tomorrow before you sleep.', minutes: 5 },
  { title: 'Screen-free hour', detail: 'One full hour with your phone out of reach, before bed.', minutes: 60 },
  { title: 'Cook or prep a cheap meal', detail: 'Make one meal yourself today. It is usually cheaper than eating out.', minutes: 30 },
  { title: 'Write a mistake log', detail: 'Write down one mistake you made while studying and how you will avoid it.', minutes: 10 },
];

const STUDY_PREFS = ['08:45', '10:30', '14:30', '16:15', '20:00'];
const WEIGHT_LABEL = ['', 'light', 'medium', 'heavy'];

function pickWeighted<T>(items: T[], weights: number[], rand: () => number): T {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (let i = 0; i < items.length; i += 1) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

export function generateDay(date: string, archive: ArchiveData, plan: PlanState, weather?: HourWeather[]): PlanDay {
  const s = plan.settings;
  const r = rng(hash32(`plan:${date}`));
  const dow = weekday(date);
  const wake = toMin(s.wake);
  const sleep = toMin(s.sleep);
  const lo = wake + 30;
  const hi = Math.min(sleep - 30, 23 * 60);
  const busy: Array<[number, number]> = [];
  const tasks: PlanTask[] = [];
  let seq = 0;
  const nextId = (k: string) => `${k}${(seq += 1)}`;

  const free = (a: number, b: number) => a >= lo && b <= hi && busy.every(([x, y]) => b + 10 <= x || a >= y + 10);
  const place = (dur: number, prefs: string[]): number => {
    for (const p of prefs) {
      const a = toMin(p);
      if (free(a, a + dur)) {
        busy.push([a, a + dur]);
        return a;
      }
    }
    for (let a = lo; a + dur <= hi; a += 15) {
      if (free(a, a + dur)) {
        busy.push([a, a + dur]);
        return a;
      }
    }
    const a = lo; // overflow: still show it, never silently drop a task
    busy.push([a, a + dur]);
    return a;
  };

  /* ----- study blocks ----- */
  const rainAt = (min: number) => weather?.find((w) => w.hour === Math.floor(min / 60))?.rain ?? 0;
  const blockCount = Math.max(2, Math.min(5, Math.round((s.studyHours * 60) / 70)));
  const blockMinutes = Math.max(45, Math.min(90, Math.round((s.studyHours * 60) / blockCount / 5) * 5));
  const pools = SYLLABUS.map((subj) => ({ subj, rest: remainingTopics(plan, subj), used: 0 })).filter((p) => p.rest.length > 0);
  const picked: Array<{ subj: SyllabusSubject; topic: SyllabusTopic }> = [];
  for (let i = 0; i < blockCount; i += 1) {
    let avail = pools.filter((p) => p.used < p.rest.length);
    if (avail.length === 0) break;
    const heavy = avail.filter((p) => p.used < 2);
    if (heavy.length > 0 && avail.length > 1) avail = heavy;
    const chosen = pickWeighted(avail, avail.map((p) => Math.max(1, p.rest.length - p.used)), r);
    picked.push({ subj: chosen.subj, topic: chosen.rest[chosen.used] });
    chosen.used += 1;
  }
  // hardest first (best focus), ties broken by the day's seed
  picked.sort((a, b) => b.topic.weight - a.topic.weight || r() - 0.5);
  // keep each subject's topics in syllabus order across the day's slots
  const perSubject = new Map<string, SyllabusTopic[]>();
  picked.forEach((p) => perSubject.set(p.subj.id, [...(perSubject.get(p.subj.id) ?? []), p.topic]));
  perSubject.forEach((list, id) => {
    const subj = SYLLABUS.find((x) => x.id === id);
    if (subj) list.sort((x, y) => subj.topics.indexOf(x) - subj.topics.indexOf(y));
  });
  const taken = new Map<string, number>();
  const ordered = picked.map((p) => {
    const n = taken.get(p.subj.id) ?? 0;
    taken.set(p.subj.id, n + 1);
    return { subj: p.subj, topic: (perSubject.get(p.subj.id) as SyllabusTopic[])[n] };
  });
  ordered.forEach(({ subj, topic }) => {
    const start = place(blockMinutes, STUDY_PREFS);
    tasks.push({
      id: nextId('study'),
      kind: 'study',
      title: `${subj.short} · ${topic.title}`,
      detail: `${topic.how}${topic.ref ? ` (${topic.ref})` : ''} · ${WEIGHT_LABEL[topic.weight]} topic`,
      start: fromMin(start),
      minutes: blockMinutes,
      required: true,
      subjectId: subj.id,
      topicId: topic.id,
      done: false,
    });
  });

  /* ----- spaced recall ----- */
  const finished: Array<{ id: string; age: number }> = [];
  for (const subj of SYLLABUS) {
    for (const tp of subj.topics) {
      if (!topicDone(plan, tp.id)) continue;
      const on = plan.doneOn[tp.id];
      finished.push({ id: tp.id, age: on ? diffDays(on, date) : 99 });
    }
  }
  const due = finished.filter((f) => [1, 3, 7, 14].includes(f.age));
  const reviewPool = due.length > 0 ? due : finished.filter((f) => f.age >= 14);
  if (reviewPool.length > 0) {
    const f = reviewPool[Math.floor(r() * reviewPool.length)];
    const hit = findTopic(f.id);
    if (hit) {
      const start = place(15, ['21:00', '20:30', '19:45']);
      tasks.push({
        id: nextId('review'),
        kind: 'review',
        title: `Recall · ${hit.topic.title}`,
        detail: 'Close the slides. Write everything you remember for 10 minutes, then check what you missed.',
        start: fromMin(start),
        minutes: 15,
        required: false,
        subjectId: hit.subject.id,
        topicId: hit.topic.id,
        done: false,
      });
    }
  }

  /* ----- walk (weather aware) ----- */
  const walkKm = Math.max(1, archive.physicalProfile?.dailyWalkTargetKm ?? 3);
  const walkMin = Math.round(walkKm * 12);
  let rainNote: string | undefined;
  if (weather && weather.length > 0) {
    const peak = weather.filter((w) => w.hour >= 7 && w.hour <= 22).sort((a, b) => b.rain - a.rain)[0];
    if (peak && peak.rain >= 40) rainNote = `Rain chance peaks at ${peak.rain}% around ${String(peak.hour).padStart(2, '0')}:00.`;
  }
  let walkStart = 17 * 60;
  let walkRain = 0;
  if (weather && weather.length > 0) {
    let best = { start: 17 * 60, score: 101 };
    for (let a = 15 * 60; a <= 19 * 60 + 30; a += 30) {
      if (!free(a, a + walkMin)) continue;
      let worst = 0;
      for (let m = a; m <= a + walkMin; m += 30) worst = Math.max(worst, rainAt(m));
      if (worst < best.score) best = { start: a, score: worst };
    }
    walkStart = best.start;
    walkRain = best.score > 100 ? 0 : best.score;
  }
  if (weather && weather.length > 0 && walkRain >= 60) {
    const start = place(20, [fromMin(walkStart), '17:00', '18:00']);
    tasks.push({
      id: nextId('walk'),
      kind: 'walk',
      title: 'Indoor cardio (rain day)',
      detail: `Rain chance is up to ${walkRain}% in every outdoor window today, so do 20 minutes of stairs, skipping or jumping jacks instead.`,
      start: fromMin(start),
      minutes: 20,
      required: false,
      done: false,
    });
  } else {
    const start = place(walkMin, [fromMin(walkStart), '17:00', '18:00']);
    tasks.push({
      id: nextId('walk'),
      kind: 'walk',
      title: `Walk ${walkKm} km`,
      detail: weather && weather.length > 0
        ? `Best weather window today (rain chance ${walkRain}%). Bring an umbrella if it is above 30%.`
        : 'Aim for the cooler part of the day.',
      start: fromMin(start),
      minutes: walkMin,
      required: false,
      done: false,
    });
  }

  /* ----- workout (Mon/Wed/Fri) ----- */
  if ([1, 3, 5].includes(dow)) {
    const routine = archive.physicalProfile?.routine?.length ? archive.physicalProfile.routine.join(', ') : 'push-ups, squats, planks';
    const start = place(30, ['19:00', '18:30', '20:30']);
    tasks.push({
      id: nextId('workout'),
      kind: 'workout',
      title: 'Strength circuit',
      detail: `${routine}. 3 rounds, rest 60 seconds between rounds.`,
      start: fromMin(start),
      minutes: 30,
      required: false,
      done: false,
    });
  }

  /* ----- money tasks ----- */
  const cap = s.foodCap;
  const dinnerRain = Math.max(rainAt(18 * 60), rainAt(19 * 60));
  const lunchRain = Math.max(rainAt(12 * 60), rainAt(13 * 60));
  const rainTip =
    dinnerRain >= 60 || lunchRain >= 60
      ? ` Rain is likely around ${dinnerRain >= lunchRain ? 'dinner' : 'lunch'} (${Math.max(dinnerRain, lunchRain)}%), so plan the meal before you head out.`
      : '';
  tasks.push({
    id: nextId('budget'),
    kind: 'budget',
    title: `Keep food at ¥${cap} or less`,
    detail: `Every yuan under the cap goes into your Reward Fund.${rainTip}`,
    start: '',
    minutes: 0,
    required: false,
    auto: 'food_cap',
    done: false,
  });
  tasks.push({
    id: nextId('budget'),
    kind: 'budget',
    title: 'Log every expense today',
    detail: 'Add each purchase in Wallet. Days you do not log do not count toward the fund.',
    start: '21:30',
    minutes: 10,
    required: false,
    auto: 'log_expenses',
    done: false,
  });
  if (dow === 2 || dow === 6) {
    tasks.push({
      id: nextId('budget'),
      kind: 'budget',
      title: 'No-spend day',
      detail: 'Nothing in Shopping, Entertainment or Other today. Food and fixed bills are fine.',
      start: '',
      minutes: 0,
      required: false,
      auto: 'no_spend',
      done: false,
    });
  }

  const lastElec = lastTxMatching(archive, /electric/i) ?? plan.startDate;
  if (diffDays(lastElec, date) >= 3) {
    tasks.push({
      id: nextId('budget'),
      kind: 'budget',
      title: 'Recharge electricity (¥30)',
      detail: 'It has been 3+ days since your last electricity top-up. Ticking this logs ¥30 in Wallet.',
      start: '',
      minutes: 0,
      required: false,
      auto: 'recharge',
      logAmount: 30,
      done: false,
    });
  }
  const lastBike = lastTxMatching(archive, /e-?bike/i) ?? plan.startDate;
  if (diffDays(lastBike, date) >= 3) {
    tasks.push({
      id: nextId('budget'),
      kind: 'budget',
      title: 'Charge the e-bike (¥3)',
      detail: 'Ticking this logs ¥3 in Wallet.',
      start: '',
      minutes: 0,
      required: false,
      auto: 'bike',
      logAmount: 3,
      done: false,
    });
  }
  const month = date.slice(0, 7);
  const phonePaid = archive.wallet.transactions.some((t) => t.type === 'expense' && /phone/i.test(t.description) && t.date.startsWith(month));
  if (!phonePaid && Number(date.slice(8, 10)) <= 5) {
    tasks.push({
      id: nextId('budget'),
      kind: 'budget',
      title: 'Pay the phone bill (¥40)',
      detail: 'Monthly bill. Ticking this logs ¥40 in Wallet.',
      start: '',
      minutes: 0,
      required: false,
      auto: 'phone',
      logAmount: 40,
      done: false,
    });
  }

  /* ----- daily surprise ----- */
  const bonus = BONUS_POOL[Math.floor(r() * BONUS_POOL.length)];
  const bStart = place(bonus.minutes > 30 ? 30 : bonus.minutes, ['13:30', '12:30', '15:30']);
  tasks.push({
    id: nextId('bonus'),
    kind: 'bonus',
    title: `Bonus · ${bonus.title}`,
    detail: bonus.detail,
    start: fromMin(bStart),
    minutes: bonus.minutes,
    required: false,
    done: false,
  });

  tasks.sort((a, b) => (a.start || '99:99').localeCompare(b.start || '99:99'));
  return { date, generatedAt: new Date().toISOString(), rainNote, tasks };
}

/* ==========================================================================
   VERIFICATION
   ========================================================================== */
export interface AutoResult {
  ok: boolean;
  text: string;
}

export function evaluateAuto(task: PlanTask, date: string, archive: ArchiveData, plan: PlanState): AutoResult {
  const cap = plan.settings.foodCap;
  const noSpend = plan.noSpendDays.includes(date);
  switch (task.auto) {
    case 'food_cap': {
      const spent = foodSpent(archive, date);
      const logged = anyTxOn(archive, date) || noSpend;
      return { ok: logged && spent <= cap, text: logged ? `¥${spent} of ¥${cap}` : 'nothing logged yet' };
    }
    case 'log_expenses': {
      const logged = anyTxOn(archive, date) || noSpend;
      return { ok: logged, text: logged ? 'logged' : 'not logged yet' };
    }
    case 'no_spend': {
      const bad = expensesOn(archive, date).filter(
        (t) => ['Shopping', 'Entertainment', 'Other'].includes(t.category) && !FIXED_RX.test(t.description),
      );
      const sum = bad.reduce((a, b) => a + b.amount, 0);
      return { ok: sum === 0, text: sum === 0 ? 'nothing spent' : `¥${sum} spent` };
    }
    default:
      return { ok: task.done, text: task.done ? 'done' : 'pending' };
  }
}

/** Auto tasks that log money are ticked by hand, so only these three are measured. */
export function isMeasured(task: PlanTask): boolean {
  return task.auto === 'food_cap' || task.auto === 'log_expenses' || task.auto === 'no_spend';
}

export function isRequired(task: PlanTask, plan: PlanState): boolean {
  if (isMeasured(task)) return false;
  if (plan.settings.penaltyScope === 'all') return true;
  return task.kind === 'study';
}

export function missedRequired(plan: PlanState, date: string): string[] {
  const day = plan.days[date];
  if (!day) return [];
  return day.tasks.filter((t) => isRequired(t, plan) && !t.done).map((t) => t.title);
}

/* ==========================================================================
   MUTATIONS (return a new archive)
   ========================================================================== */
const XP_STUDY = [0, 25, 35, 50];

function questFor(task: PlanTask, date: string, note: string): QuestItem {
  const topic = task.topicId ? findTopic(task.topicId)?.topic : undefined;
  const weight = topic?.weight ?? 1;
  let xp = 15;
  let category: QuestItem['category'] = 'personal';
  let difficulty: QuestItem['difficulty'] = 'Easy';
  if (task.kind === 'study') {
    xp = XP_STUDY[weight];
    category = 'academic';
    difficulty = weight === 3 ? 'Hard' : weight === 2 ? 'Normal' : 'Easy';
  } else if (task.kind === 'review') {
    category = 'academic';
  } else if (task.kind === 'workout') {
    xp = 40;
    category = 'physical';
    difficulty = 'Normal';
  } else if (task.kind === 'walk') {
    xp = 20;
    category = 'physical';
  } else if (task.kind === 'budget') {
    xp = 10;
    category = 'financial';
  }
  return {
    id: `plan_${date}_${task.id}`,
    title: task.title,
    description: task.detail,
    category,
    difficulty,
    xpReward: xp,
    scope: 'daily',
    date,
    status: 'completed',
    completedAt: new Date().toISOString(),
    evidence: note || 'Completed from the Daily Plan',
    isCustom: true,
  };
}

function replaceDay(plan: PlanState, day: PlanDay): PlanState {
  return { ...plan, days: { ...plan.days, [day.date]: day } };
}

export function completeTask(archive: ArchiveData, today: string, date: string, taskId: string, note: string): ArchiveData {
  const plan = getPlan(archive, today);
  const day = plan.days[date];
  const task = day?.tasks.find((t) => t.id === taskId);
  if (!day || !task || task.done) return archive;
  const nowIso = new Date().toISOString();
  const nextTask: PlanTask = { ...task, done: true, doneAt: nowIso, note: note || undefined };
  let nextPlan = replaceDay(plan, { ...day, tasks: day.tasks.map((t) => (t.id === taskId ? nextTask : t)) });
  if (task.topicId && task.kind === 'study') {
    nextPlan = {
      ...nextPlan,
      progress: { ...nextPlan.progress, [task.topicId]: true },
      doneOn: { ...nextPlan.doneOn, [task.topicId]: date },
    };
  }
  let wallet = archive.wallet;
  if (task.logAmount) {
    const tx: WalletTransaction = {
      id: `plan_tx_${date}_${task.id}`,
      type: 'expense',
      amount: task.logAmount,
      category: task.auto === 'bike' ? 'Transport' : 'Other',
      description: task.auto === 'recharge' ? 'Electricity recharge' : task.auto === 'bike' ? 'E-bike charging' : 'Phone bill',
      date,
      createdAt: nowIso,
    };
    wallet = { ...wallet, transactions: [...wallet.transactions, tx] };
  }
  const quest = questFor(task, date, note);
  const dailyQuests = archive.dailyQuests.some((q) => q.id === quest.id) ? archive.dailyQuests : [...archive.dailyQuests, quest];
  return { ...archive, plan: nextPlan, wallet, dailyQuests };
}

export function undoTask(archive: ArchiveData, today: string, date: string, taskId: string): ArchiveData {
  const plan = getPlan(archive, today);
  const day = plan.days[date];
  const task = day?.tasks.find((t) => t.id === taskId);
  if (!day || !task || !task.done) return archive;
  let nextPlan = replaceDay(plan, {
    ...day,
    tasks: day.tasks.map((t) => (t.id === taskId ? { ...t, done: false, doneAt: undefined, note: undefined } : t)),
  });
  if (task.topicId && task.kind === 'study' && plan.doneOn[task.topicId] === date) {
    const progress = { ...nextPlan.progress };
    delete progress[task.topicId];
    const doneOn = { ...nextPlan.doneOn };
    delete doneOn[task.topicId];
    nextPlan = { ...nextPlan, progress, doneOn };
  }
  const wallet = task.logAmount
    ? { ...archive.wallet, transactions: archive.wallet.transactions.filter((t) => t.id !== `plan_tx_${date}_${task.id}`) }
    : archive.wallet;
  return {
    ...archive,
    plan: nextPlan,
    wallet,
    dailyQuests: archive.dailyQuests.filter((q) => q.id !== `plan_${date}_${task.id}`),
  };
}

export function pruneDays(plan: PlanState, today: string): PlanState {
  const keep: Record<string, PlanDay> = {};
  for (const [d, v] of Object.entries(plan.days)) if (diffDays(d, today) <= 45) keep[d] = v;
  return { ...plan, days: keep, penaltyLog: plan.penaltyLog.slice(-60) };
}

/* ==========================================================================
   REWARD FUND
   Each logged day under the food cap adds the difference to a real savings
   pot. Rewards are paid from the pot in order.
   ========================================================================== */
export interface FundSummary {
  saved: number;
  claimed: number;
  available: number;
  avg7: number;
  todayProvisional: number;
  rewards: Array<{ id: string; name: string; cost: number; claimedOn?: string; allocated: number; ready: boolean; daysToGo: number | null }>;
  cycleDay: number;
  cycleLength: number;
}

export function computeFund(archive: ArchiveData, plan: PlanState, today: string): FundSummary {
  const cap = plan.settings.foodCap;
  const perDay: number[] = [];
  let saved = 0;
  for (let d = plan.startDate; d < today; d = addDaysIso(d, 1)) {
    const counted = anyTxOn(archive, d) || plan.noSpendDays.includes(d);
    const day = counted ? Math.max(0, cap - foodSpent(archive, d)) : 0;
    saved += day;
    if (counted) perDay.push(day);
  }
  const last7 = perDay.slice(-7);
  const avg7 = last7.length ? last7.reduce((a, b) => a + b, 0) / last7.length : 0;
  const todayCounted = anyTxOn(archive, today) || plan.noSpendDays.includes(today);
  const todayProvisional = todayCounted ? Math.max(0, cap - foodSpent(archive, today)) : 0;

  const claimed = plan.settings.rewards.reduce((s, r) => (r.claimedOn ? s + r.cost : s), 0);
  const available = Math.max(0, saved - claimed);
  let pool = available;
  const rewards = plan.settings.rewards.map((r) => {
    if (r.claimedOn) return { ...r, allocated: r.cost, ready: false, daysToGo: 0 };
    const allocated = Math.min(r.cost, pool);
    pool -= allocated;
    const missing = r.cost - allocated;
    return {
      ...r,
      allocated,
      ready: missing <= 0,
      daysToGo: missing <= 0 ? 0 : avg7 > 0 ? Math.ceil(missing / avg7) : null,
    };
  });
  const cycleLength = 25;
  const cycleDay = (Math.max(0, diffDays(plan.startDate, today)) % cycleLength) + 1;
  return { saved, claimed, available, avg7, todayProvisional, rewards, cycleDay, cycleLength };
}

/* ==========================================================================
   WALLET + RESETS
   ========================================================================== */
export function toggleNoSpend(archive: ArchiveData, today: string, date: string): ArchiveData {
  const plan = getPlan(archive, today);
  const has = plan.noSpendDays.includes(date);
  return {
    ...archive,
    plan: { ...plan, noSpendDays: has ? plan.noSpendDays.filter((d) => d !== date) : [...plan.noSpendDays, date] },
  };
}

export function resetProgress(archive: ArchiveData, today: string): ArchiveData {
  const plan = getPlan(archive, today);
  return { ...archive, plan: { ...plan, progress: {}, doneOn: {} } };
}
