import type { ArchiveData, ThemeMode, GoalItem, DailyEntry, WeeklyReflection, MemoryItem } from '../types';
import {
  createDefaultPhysicalProfile,
  createDefaultSubjects,
  createInitialArchive,
} from '../data/sampleData';
import {
  formatIsoDateLocal,
  generateDailyQuestsForDate,
  generateMainQuestForDate,
  rolloverDailyQuestsIfNeeded,
  todayIsoLocal,
} from './quests';

export const STORAGE_KEY = 'forestretched_system_v4';
const LEGACY_KEYS = ['forestretched_personal_archive_v3', 'forestretched_personal_archive_v2'];
export const ESTIMATED_QUOTA_KB = 5120;

function normalizeTheme(theme: unknown): ThemeMode {
  if (theme === 'hologram' || theme === 'abyssal' || theme === 'calm' || theme === 'editorial' || theme === 'frost') {
    return theme;
  }
  return 'hologram';
}

/**
 * Safely loads v4 data or migrates existing v2/v3 user data without deleting
 * real user entries, photos, memories, or transactions. Strips old sample records
 * so progression starts honestly.
 */
export function loadArchive(): ArchiveData {
  try {
    const rawV4 = localStorage.getItem(STORAGE_KEY);
    if (rawV4) {
      const parsed = JSON.parse(rawV4) as Partial<ArchiveData>;
      return hydrateAndRollover(parsed);
    }

    // Attempt safe non-destructive migration from v3 or v2
    for (const legacyKey of LEGACY_KEYS) {
      const rawLegacy = localStorage.getItem(legacyKey);
      if (rawLegacy) {
        const legacy = JSON.parse(rawLegacy) as Record<string, unknown>;
        const migrated = migrateLegacyArchive(legacy);
        saveArchive(migrated);
        return migrated;
      }
    }

    const fresh = createInitialArchive();
    saveArchive(fresh);
    return fresh;
  } catch {
    // Preserve the exact broken payload before the app's normal persistence effect
    // writes a clean archive. Never silently destroy the only copy of user data.
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const recoveryKey = `forestretched_recovery_${new Date().toISOString().replace(/[:.]/g, '-')}`;
        if (!localStorage.getItem(recoveryKey)) localStorage.setItem(recoveryKey, raw);
      }
    } catch {
      // Storage itself may be unavailable; return a safe in-memory starter state.
    }
    return createInitialArchive();
  }
}

function hydrateAndRollover(parsed: Partial<ArchiveData>): ArchiveData {
  const base = createInitialArchive();
  const subjects =
    Array.isArray(parsed.subjects) && parsed.subjects.length > 0
      ? parsed.subjects
      : createDefaultSubjects();
  const physicalProfile = {
    ...createDefaultPhysicalProfile(),
    ...(parsed.physicalProfile ?? {}),
    weightHistory: Array.isArray(parsed.physicalProfile?.weightHistory)
      ? parsed.physicalProfile.weightHistory
      : [],
  };
  const today = todayIsoLocal();

  const hydrated: ArchiveData = {
    version: 4,
    theme: normalizeTheme(parsed.theme),
    equippedTitleId: parsed.equippedTitleId ?? 'awakened',
    coreAuraMode: parsed.coreAuraMode ?? 'cyan',
    game: parsed.game,
    plan: parsed.plan,
    lastQuestDate: parsed.lastQuestDate ?? today,
    profile: parsed.profile ? { ...base.profile, ...parsed.profile } : base.profile,
    physicalProfile,
    activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [],
    subjects,
    studySessions: Array.isArray(parsed.studySessions) ? parsed.studySessions : [],
    mainQuest: parsed.mainQuest ?? generateMainQuestForDate(today, subjects),
    dailyQuests: Array.isArray(parsed.dailyQuests)
      ? parsed.dailyQuests
      : generateDailyQuestsForDate(today, subjects, physicalProfile),
    persistentQuests: Array.isArray(parsed.persistentQuests)
      ? parsed.persistentQuests
      : base.persistentQuests,
    questHistory: Array.isArray(parsed.questHistory) ? parsed.questHistory : [],
    wallet: parsed.wallet
      ? {
          currency: 'CNY',
          openingBalance:
            typeof parsed.wallet.openingBalance === 'number'
              ? parsed.wallet.openingBalance
              : 3333,
          monthlyBudget:
            typeof parsed.wallet.monthlyBudget === 'number'
              ? parsed.wallet.monthlyBudget
              : 0,
          transactions: Array.isArray(parsed.wallet.transactions)
            ? parsed.wallet.transactions
            : [],
        }
      : base.wallet,
    dailyEntries: Array.isArray(parsed.dailyEntries) ? parsed.dailyEntries : [],
    weeks: Array.isArray(parsed.weeks) ? parsed.weeks : [],
    memories: Array.isArray(parsed.memories) ? parsed.memories : [],
    planHistory:
      parsed.planHistory && typeof parsed.planHistory === 'object' && !Array.isArray(parsed.planHistory)
        ? parsed.planHistory
        : {},
  };

  return rolloverDailyQuestsIfNeeded(hydrated).updated;
}

function migrateLegacyArchive(legacy: Record<string, unknown>): ArchiveData {
  const base = createInitialArchive();
  const stripSamples = <T,>(arr: unknown): T[] =>
    Array.isArray(arr)
      ? (arr.filter((item: unknown) => {
          if (!item || typeof item !== 'object') return true;
          return !('isSample' in item && (item as { isSample?: unknown }).isSample === true);
        }) as T[])
      : [];

  const legacyProfile = legacy.profile as ArchiveData['profile'] | undefined;
  const legacyPhysical = legacy.physicalProfile as Partial<ArchiveData['physicalProfile']> | undefined;
  const legacyActivity = Array.isArray(legacy.activityLogs)
    ? (legacy.activityLogs as Array<{ date: string; walkingKm: number; bikeUsed: boolean; updatedAt: string }>).map(
        (l) => ({
          date: l.date,
          walkingKm: Number(l.walkingKm) || 0,
          bikeUsed: Boolean(l.bikeUsed),
          workoutCompleted: false,
          exercises: [],
          updatedAt: l.updatedAt || new Date().toISOString(),
        }),
      )
    : [];

  const legacyTx = Array.isArray(legacy.walletTransactions)
    ? (legacy.walletTransactions as ArchiveData['wallet']['transactions'])
    : [];

  // Reconstruct openingBalance honestly if legacy stored running walletBalance
  let openingBalance = 3333;
  if (typeof legacy.walletBalance === 'number') {
    const netDelta = legacyTx.reduce(
      (acc, tx) => acc + (tx.type === 'income' ? tx.amount : -tx.amount),
      0,
    );
    openingBalance = Math.round((legacy.walletBalance - netDelta) * 100) / 100;
  }

  return hydrateAndRollover({
    ...base,
    theme: normalizeTheme(legacy.theme),
    profile: legacyProfile
      ? {
          ...base.profile,
          ...legacyProfile,
          photoUrl:
            legacyProfile.photoUrl && !legacyProfile.photoUrl.includes('images.unsplash.com')
              ? legacyProfile.photoUrl
              : '',
          goals: stripSamples<GoalItem>(legacyProfile.goals),
        }
      : base.profile,
    physicalProfile: legacyPhysical
      ? {
          ...base.physicalProfile,
          ...legacyPhysical,
          startingWeightKg: legacyPhysical.currentWeightKg ?? 82,
        }
      : base.physicalProfile,
    activityLogs: legacyActivity,
    wallet: {
      currency: 'CNY',
      openingBalance,
      monthlyBudget: 0,
      transactions: legacyTx,
    },
    dailyEntries: stripSamples<DailyEntry>(legacy.dailyEntries),
    weeks: stripSamples<WeeklyReflection>(legacy.weeks),
    memories: stripSamples<MemoryItem>(legacy.memories),
  });
}

export function saveArchive(data: ArchiveData): { ok: boolean; error?: string } {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Browser storage is full. Export a JSON backup and remove older high-res images.',
    };
  }
}

export function getStorageStats(): { usedKb: number; quotaKb: number; percent: number } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? '';
    const bytes = new Blob([raw]).size;
    const usedKb = Math.round(bytes / 1024);
    const percent = Math.min(100, Math.round((usedKb / ESTIMATED_QUOTA_KB) * 100));
    return { usedKb, quotaKb: ESTIMATED_QUOTA_KB, percent };
  } catch {
    return { usedKb: 0, quotaKb: ESTIMATED_QUOTA_KB, percent: 0 };
  }
}

export const formatIsoDate = formatIsoDateLocal;
export const todayIso = todayIsoLocal;

export function formatDisplayDate(iso: string): string {
  if (!iso) return '';
  const parts = iso.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return iso;
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  return d.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function makeId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
