export type ThemeMode = 'hologram' | 'abyssal' | 'calm' | 'editorial';

export type NavSection =
  | 'overview'
  | 'status'
  | 'today'
  | 'physical'
  | 'activity'
  | 'learning'
  | 'wallet'
  | 'memories'
  | 'weeks'
  | 'whoami'
  | 'evolution'
  | 'plan';

export interface DailyEntry {
  id: string;
  date: string; // YYYY-MM-DD (local)
  title: string;
  happened: string;
  activities: string[];
  reflections: string;
  studied: string;
  tags: string[];
  photoUrl?: string;
  photoCaption?: string;
  updatedAt: string;
}

export interface GoalItem {
  id: string;
  title: string;
  category: string;
  achieved: boolean;
  targetDate?: string;
  achievedDate?: string;
}

export interface PersonalProfile {
  name: string;
  headline: string;
  about: string;
  photoUrl: string;
  interests: string[];
  values: string[];
  ambitions: string[];
  enjoyments: string[];
  descriptions: string;
  goals: GoalItem[];
}

/* ================= ACADEMIC SYSTEM ================= */
export type ChapterStatus = 'not_started' | 'in_progress' | 'completed';

export interface ChapterTask {
  id: string;
  title: string;
  completed: boolean;
  completedDate?: string;
}

export interface AcademicChapter {
  id: string;
  title: string;
  status: ChapterStatus;
  notes: string;
  learnedSummary: string;
  deadline?: string;
  completedDate?: string;
  tasks: ChapterTask[];
  updatedAt: string;
}

export interface AcademicSubject {
  id: string;
  name: string;
  code: string;
  description: string;
  dailyTargetChapters: number;
  chapters: AcademicChapter[];
}

export interface StudySessionLog {
  id: string;
  date: string; // YYYY-MM-DD
  subjectId: string;
  subjectName: string;
  chapterTitle: string;
  learned: string;
  createdAt: string;
}

/* ================= QUEST SYSTEM ================= */
export type QuestCategory = 'academic' | 'physical' | 'personal' | 'financial';
export type QuestDifficulty = 'Easy' | 'Normal' | 'Hard' | 'Trial';
export type QuestStatus = 'active' | 'completed' | 'missed';
export type QuestScope = 'daily' | 'weekly' | 'long_term';

export interface QuestItem {
  id: string;
  title: string;
  description: string;
  category: QuestCategory;
  difficulty: QuestDifficulty;
  xpReward: number;
  scope: QuestScope;
  date: string; // YYYY-MM-DD for daily, or start date for weekly/long-term
  status: QuestStatus;
  completedAt?: string;
  evidence?: string;
  linkedSubjectId?: string;
  isCustom?: boolean;
}

export interface MainQuestObjective {
  id: string;
  label: string;
  subjectId?: string;
  completed: boolean;
  evidence?: string;
}

export interface MainQuest {
  title: string;
  subtitle: string;
  date: string; // YYYY-MM-DD
  xpReward: number;
  objectives: MainQuestObjective[];
  completedAt?: string;
}

export interface HistoricalQuestRecord {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  category: QuestCategory;
  difficulty: QuestDifficulty;
  xpReward: number;
  status: 'completed' | 'missed';
  evidence?: string;
}

/* ================= PHYSICAL & ACTIVITY ================= */
export interface WeightEntry {
  id: string;
  date: string;
  weightKg: number;
  note?: string;
}

export interface PhysicalProfile {
  age: number;
  heightCm: number;
  startingWeightKg: number;
  currentWeightKg: number;
  targetWeightKg: number;
  targetLabel: string;
  waistCm?: number;
  dailyWalkTargetKm: number;
  routine: string[];
  workoutFrequency: string;
  weightHistory: WeightEntry[];
}

export interface WorkoutExercise {
  id: string;
  name: string;
  sets: number;
  reps: number;
  weightKg?: number;
}

export interface ActivityLog {
  date: string; // YYYY-MM-DD
  walkingKm: number;
  bikeUsed: boolean;
  workoutCompleted: boolean;
  exercises: WorkoutExercise[];
  notes?: string;
  updatedAt: string;
}

/* ================= WALLET / FINANCES ================= */
export type ExpenseCategory =
  | 'Food'
  | 'Transport'
  | 'Rent'
  | 'Shopping'
  | 'Education'
  | 'Entertainment'
  | 'Health'
  | 'Other';

export interface WalletTransaction {
  id: string;
  type: 'income' | 'expense';
  amount: number;
  category: string;
  description: string;
  date: string; // YYYY-MM-DD
  createdAt: string;
}

export interface WalletState {
  currency: 'CNY';
  openingBalance: number;
  monthlyBudget: number;
  transactions: WalletTransaction[];
}

/* ================= WEEKLY & MEMORIES ================= */
export interface WeeklyReflection {
  id: string;
  weekLabel: string;
  startDate: string;
  endDate: string;
  happened: string;
  learned: string;
  accomplished: string;
  struggled: string;
  memorable: string;
  lessons: string;
  updatedAt: string;
}

export interface MemoryItem {
  id: string;
  title: string;
  date: string;
  location: string;
  description: string;
  photoUrl: string;
  tags: string[];
  updatedAt: string;
}

/* ================= MONARCH / GAME LAYER ================= */
export interface GameState {
  /** Unlocked skill-tree node ids. */
  skills: string[];
  /** chestId -> item id that dropped ('essence' when the collection was complete). */
  loot: Record<string, string>;
  /** Gate ids whose reward chest the player has claimed. */
  claimedGates: string[];
  /** Custom names given to shadow soldiers, keyed by shadow id. */
  shadowNames: Record<string, string>;
  equipped: { trail?: string; frame?: string; hall?: string };
  /** Last boss damage the player has already watched land, per gate id. */
  gateSeen: Record<string, number>;
}

/* ================= SMART DAILY PLAN ================= */
export type PlanTaskKind = 'study' | 'review' | 'workout' | 'walk' | 'budget' | 'bonus';
export type PlanAuto = 'food_cap' | 'log_expenses' | 'no_spend' | 'recharge' | 'bike' | 'phone';

export interface PlanTask {
  id: string;
  kind: PlanTaskKind;
  title: string;
  detail: string;
  /** HH:MM start, or empty for all-day tasks. */
  start: string;
  minutes: number;
  /** Failing a required task can trigger the penalty. */
  required: boolean;
  subjectId?: string;
  topicId?: string;
  /** Automatically verified from the wallet instead of ticked by hand. */
  auto?: PlanAuto;
  /** Money logged when this task is completed (recharge, bike, phone). */
  logAmount?: number;
  done: boolean;
  doneAt?: string;
  note?: string;
}

export interface PlanDay {
  date: string;
  generatedAt: string;
  rainNote?: string;
  tasks: PlanTask[];
}

export interface PlanReward {
  id: string;
  name: string;
  cost: number;
  /** Money deliberately set aside for this purchase; does not imply ownership. */
  savedAmount?: number;
  targetDate?: string;
  claimedOn?: string;
}

export interface PlanSettings {
  wake: string;
  sleep: string;
  studyHours: number;
  foodCap: number;
  location?: { name: string; lat: number; lon: number };
  /** 'study' = only the study blocks are must-do; 'all' = every non-auto task. */
  penaltyScope: 'study' | 'all';
  penaltyPerMiss: number;
  penaltyDailyCap: number;
  rewards: PlanReward[];
}

export interface PenaltyEntry {
  date: string;
  missed: string[];
  deleted: number;
  note?: string;
}

export interface PlanState {
  startDate: string;
  settings: PlanSettings;
  /** topicId -> done override (falls back to the syllabus default). */
  progress: Record<string, boolean>;
  /** topicId -> date it was finished through the plan. */
  doneOn: Record<string, string>;
  days: Record<string, PlanDay>;
  noSpendDays: string[];
  penaltyArmed: boolean;
  penaltyArmedOn?: string;
  /** A disarm request takes effect after the next midnight judgement. */
  disarmRequestedOn?: string;
  processedDates: string[];
  penaltyLog: PenaltyEntry[];
  /** Photo ids queued to be shown dissolving, then deleted. */
  pendingDeletions: string[];
}

/* ================= ROOT ARCHIVE ================= */
import type { PlanDay } from './utils/smartPlan';

export interface ArchiveData {
  version: number;
  theme: ThemeMode;
  equippedTitleId?: string;
  coreAuraMode?: 'cyan' | 'violet' | 'emerald' | 'gold';
  game?: GameState;
  plan?: PlanState;
  lastQuestDate: string; // YYYY-MM-DD
  profile: PersonalProfile;
  physicalProfile: PhysicalProfile;
  activityLogs: ActivityLog[];
  subjects: AcademicSubject[];
  studySessions: StudySessionLog[];
  mainQuest: MainQuest;
  dailyQuests: QuestItem[];
  persistentQuests: QuestItem[]; // weekly & long_term
  questHistory: HistoricalQuestRecord[];
  wallet: WalletState;
  dailyEntries: DailyEntry[];
  weeks: WeeklyReflection[];
  memories: MemoryItem[];
  /** Smart Daily Plan records keyed by YYYY-MM-DD. Optional so older saves still load. */
  planHistory?: Record<string, PlanDay>;
  /** Monarch layer state (skills, loot, gates). Optional so older saves still load. */
  game?: GameState;
}

/** Monarch layer state, matching the fields used in utils/game.ts. */
export interface GameState {
  skills: string[];
  loot: Record<string, string>;
  claimedGates: string[];
  shadowNames: Record<string, string>;
  equipped: Record<string, any>;
  gateSeen: Record<string, any>;
}

/* ================= LEVELING & STATUS ================= */
export interface ToastMessage {
  id: string;
  text: string;
  type: 'info' | 'success' | 'error';
}

export interface RankInfo {
  code: string;
  label: string;
  className: string;
  color: string;
  secondaryColor: string;
}

export interface StatBlock {
  code: 'INT' | 'VIT' | 'DIS' | 'WIS' | 'FIN';
  name: string;
  value: number;
  maxForBar: number;
  sourceSummary: string;
}

export interface TitleBadge {
  id: string;
  name: string;
  description: string;
  requirement: string;
  unlocked: boolean;
}

export interface AchievementBadge {
  id: string;
  name: string;
  detail: string;
  unlocked: boolean;
}

export interface XpSourceRow {
  label: string;
  count: number;
  xp: number;
}

export interface PlayerSystemState {
  level: number;
  totalXp: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  progressPercent: number;
  rank: RankInfo;
  activeStreakDays: number;
  studyStreakDays: number;
  workoutDaysThisWeek: number;
  stats: StatBlock[];
  titles: TitleBadge[];
  equippedTitle: TitleBadge;
  badges: AchievementBadge[];
  xpBreakdown: XpSourceRow[];
  dailyQuestCompletion: { completed: number; total: number };
  academicCompletion: { completedChapters: number; totalChapters: number; percent: number };
}
