import type {
  AchievementBadge,
  ArchiveData,
  PlayerSystemState,
  RankInfo,
  StatBlock,
  TitleBadge,
  XpSourceRow,
} from '../types';
import { formatIsoDateLocal, todayIsoLocal } from './quests';

function xpNeededForLevel(level: number): number {
  return 150 + (level - 1) * 75;
}

function getRankForLevel(level: number): RankInfo {
  if (level >= 40) {
    return { code: 'SS', label: 'SS-RANK', className: 'Apex', color: '#c084fc', secondaryColor: '#38bdf8' };
  }
  if (level >= 30) {
    return { code: 'S', label: 'S-RANK', className: 'Ascendant', color: '#f59e0b', secondaryColor: '#ec4899' };
  }
  if (level >= 22) {
    return { code: 'A', label: 'A-RANK', className: 'Sovereign', color: '#f43f5e', secondaryColor: '#a855f7' };
  }
  if (level >= 15) {
    return { code: 'B', label: 'B-RANK', className: 'Warden', color: '#a78bfa', secondaryColor: '#38bdf8' };
  }
  if (level >= 10) {
    return { code: 'C', label: 'C-RANK', className: 'Vanguard', color: '#38bdf8', secondaryColor: '#818cf8' };
  }
  if (level >= 5) {
    return { code: 'D', label: 'D-RANK', className: 'Initiate', color: '#34d399', secondaryColor: '#38bdf8' };
  }
  return { code: 'E', label: 'E-RANK', className: 'Awakened', color: '#38bdf8', secondaryColor: '#8b5cf6' };
}

function computeStreakFromDates(dateSet: Set<string>): number {
  const cursor = new Date();
  cursor.setHours(0, 0, 0, 0);
  const todayStr = formatIsoDateLocal(cursor);
  if (!dateSet.has(todayStr)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  while (dateSet.has(formatIsoDateLocal(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function computeWalletBalance(wallet: ArchiveData['wallet']): number {
  const delta = wallet.transactions.reduce(
    (sum, tx) => sum + (tx.type === 'income' ? tx.amount : -tx.amount),
    0,
  );
  return Math.round((wallet.openingBalance + delta) * 100) / 100;
}

/**
 * Pure, deterministic progression engine.
 * Starts at Level 1 · 0 XP. Editing an existing record never awards duplicate XP.
 * Missed quests never subtract XP.
 */
export function calculateSystemState(archive: ArchiveData): PlayerSystemState {
  // 1. Academic accomplishments
  let totalChapters = 0;
  let completedChapters = 0;
  let completedSubtasks = 0;

  for (const subj of archive.subjects) {
    totalChapters += subj.chapters.length;
    for (const ch of subj.chapters) {
      if (ch.status === 'completed') completedChapters += 1;
      completedSubtasks += ch.tasks.filter((t) => t.completed).length;
    }
  }
  // Academic chapters, activity, journals and transactions feed real attributes
  // and achievements. XP is awarded only through quest records to prevent the
  // same action being counted once as a record and again as a quest.

  // 2. Quest completions (today + historical + persistent). Main Quest is an
  // aggregate display of academic objectives and intentionally awards 0 XP.
  const completedDailyToday = archive.dailyQuests.filter((q) => q.status === 'completed');
  const completedHistorical = archive.questHistory.filter(
    (q) => q.status === 'completed' && !q.title.startsWith('[MAIN QUEST]'),
  );
  const completedPersistent = archive.persistentQuests.filter((q) => q.status === 'completed');
  const mainQuestClearedToday =
    archive.mainQuest.objectives.length > 0 &&
    archive.mainQuest.objectives.every((o) => o.completed);

  const questsCompletedCount =
    completedDailyToday.length + completedHistorical.length + completedPersistent.length;

  const questsXp =
    completedDailyToday.reduce((s, q) => s + q.xpReward, 0) +
    completedHistorical.reduce((s, q) => s + q.xpReward, 0) +
    completedPersistent.reduce((s, q) => s + q.xpReward, 0);

  // 3. Physical activity logs (unique by date — editing same date does not farm XP)
  const walkingDays = archive.activityLogs.filter((l) => l.walkingKm > 0).length;
  const workoutDays = archive.activityLogs.filter((l) => l.workoutCompleted).length;
  const physicalXp = walkingDays * 20 + workoutDays * 40;

  // 4. Daily journal & reflections (unique by date)
  const journalDays = archive.dailyEntries.length;
  const reflectionDays = archive.dailyEntries.filter((d) => d.reflections.trim().length > 0).length;
  const journalXp = journalDays * 35 + reflectionDays * 15;

  // 5. Weekly reviews & achieved personal goals
  const weeklyReviews = archive.weeks.length;
  const achievedGoals = archive.profile.goals.filter((g) => g.achieved).length;
  const milestoneXp = weeklyReviews * 100 + achievedGoals * 200;

  // 6. Memories archived & wallet tracking days
  const memoriesXp = archive.memories.length * 25;
  const uniqueTxDates = new Set(archive.wallet.transactions.map((t) => t.date)).size;
  const financeXp = uniqueTxDates * 15;

  const xpBreakdown: XpSourceRow[] = [
    { label: 'Verified Quest Completions', count: questsCompletedCount, xp: questsXp },
  ];

  const totalXp = xpBreakdown.reduce((sum, r) => sum + r.xp, 0);

  // Level calculation
  let level = 1;
  let remaining = totalXp;
  while (remaining >= xpNeededForLevel(level)) {
    remaining -= xpNeededForLevel(level);
    level += 1;
  }
  const xpForNextLevel = xpNeededForLevel(level);
  const progressPercent = Math.min(100, Math.round((remaining / xpForNextLevel) * 100));
  const rank = getRankForLevel(level);

  // Streaks
  const activeDates = new Set<string>();
  archive.dailyEntries.forEach((d) => activeDates.add(d.date));
  archive.activityLogs.forEach((a) => {
    if (a.walkingKm > 0 || a.workoutCompleted || a.bikeUsed) activeDates.add(a.date);
  });
  archive.studySessions.forEach((s) => activeDates.add(s.date));
  completedDailyToday.forEach((q) => activeDates.add(q.date));
  completedHistorical.forEach((q) => activeDates.add(q.date));
  const activeStreakDays = computeStreakFromDates(activeDates);

  const studyDates = new Set<string>();
  archive.studySessions.forEach((s) => studyDates.add(s.date));
  archive.subjects.forEach((subj) =>
    subj.chapters.forEach((c) => {
      if (c.completedDate) studyDates.add(c.completedDate);
    }),
  );
  const studyStreakDays = computeStreakFromDates(studyDates);

  // Workouts in last 7 days
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
  const cutoffIso = formatIsoDateLocal(sevenDaysAgo);
  const workoutDaysThisWeek = archive.activityLogs.filter(
    (l) => l.workoutCompleted && l.date >= cutoffIso,
  ).length;

  // Monthly budget check for FIN attribute
  const currentMonth = todayIsoLocal().slice(0, 7);
  const monthlySpent = archive.wallet.transactions
    .filter((t) => t.type === 'expense' && t.date.startsWith(currentMonth))
    .reduce((s, t) => s + t.amount, 0);
  const withinBudgetBonus =
    uniqueTxDates > 0 && archive.wallet.monthlyBudget > 0 && monthlySpent <= archive.wallet.monthlyBudget
      ? 5
      : 0;

  // 5 Honest Real-Life Attributes (base 0 — grows purely from real logged actions)
  const totalWalkKm = archive.activityLogs.reduce((s, l) => s + l.walkingKm, 0);
  const stats: StatBlock[] = [
    {
      code: 'INT',
      name: 'Intelligence',
      value: completedChapters * 4 + completedSubtasks + archive.studySessions.length * 2,
      maxForBar: 100,
      sourceSummary: `${completedChapters} chapters · ${completedSubtasks} sub-tasks · ${studyStreakDays}d study streak`,
    },
    {
      code: 'VIT',
      name: 'Vitality',
      value: workoutDays * 3 + Math.floor(totalWalkKm / 2),
      maxForBar: 100,
      sourceSummary: `${workoutDays} workouts · ${totalWalkKm.toFixed(1)} km walked`,
    },
    {
      code: 'DIS',
      name: 'Discipline',
      value: questsCompletedCount * 2 + activeStreakDays * 2 + weeklyReviews * 3,
      maxForBar: 100,
      sourceSummary: `${questsCompletedCount} quests cleared · ${activeStreakDays}d active streak`,
    },
    {
      code: 'WIS',
      name: 'Wisdom',
      value: reflectionDays * 3 + weeklyReviews * 4 + achievedGoals * 5,
      maxForBar: 100,
      sourceSummary: `${reflectionDays} reflections · ${weeklyReviews} weekly reviews`,
    },
    {
      code: 'FIN',
      name: 'Financial Control',
      value: uniqueTxDates * 2 + withinBudgetBonus,
      maxForBar: 100,
      sourceSummary:
        uniqueTxDates === 0
          ? 'No transactions logged yet'
          : archive.wallet.monthlyBudget > 0
            ? `${uniqueTxDates} tracked days · ¥${monthlySpent.toFixed(0)} / ¥${archive.wallet.monthlyBudget} this month`
            : `${uniqueTxDates} tracked days · No monthly budget set`,
    },
  ];

  // Cosmetic Titles (earned honestly)
  const titles: TitleBadge[] = [
    {
      id: 'awakened',
      name: 'Awakened',
      description: 'Accepted the real-life system at Level 1.',
      requirement: 'Starting title',
      unlocked: true,
    },
    {
      id: 'first_step',
      name: 'First Step',
      description: 'Moved from intention to recorded action.',
      requirement: 'Complete your first quest or chapter',
      unlocked: questsCompletedCount >= 1 || completedChapters >= 1,
    },
    {
      id: 'scholar',
      name: 'CS Scholar',
      description: 'Builds real mastery across Java, Discrete Math, and Probability.',
      requirement: 'Complete 3+ academic chapters',
      unlocked: completedChapters >= 3,
    },
    {
      id: 'iron_pace',
      name: 'Iron Pace',
      description: 'Shows up for walking and strength training consistently.',
      requirement: 'Log 5+ workouts or 20+ km walked',
      unlocked: workoutDays >= 5 || totalWalkKm >= 20,
    },
    {
      id: 'chronicler',
      name: 'Night Chronicler',
      description: 'Documents life honestly without filter.',
      requirement: 'Write 5+ daily journal entries',
      unlocked: journalDays >= 5,
    },
    {
      id: 'steward',
      name: 'Ledger Keeper',
      description: 'Maintains clarity over every yuan earned and spent.',
      requirement: 'Log transactions across 5+ days',
      unlocked: uniqueTxDates >= 5,
    },
    {
      id: 'vanguard',
      name: 'System Vanguard',
      description: 'Sustained real-world discipline across chapters.',
      requirement: 'Reach Level 10',
      unlocked: level >= 10,
    },
  ];

  const unlockedTitles = titles.filter((t) => t.unlocked);
  const equippedTitle =
    unlockedTitles.find((t) => t.id === archive.equippedTitleId) ?? titles[0];

  const badges: AchievementBadge[] = [
    {
      id: 'b_first_quest',
      name: 'First Quest Cleared',
      detail: 'Completed your first real-life quest',
      unlocked: questsCompletedCount >= 1,
    },
    {
      id: 'b_first_chapter',
      name: 'Chapter Conquered',
      detail: 'Completed an academic chapter with notes',
      unlocked: completedChapters >= 1,
    },
    {
      id: 'b_first_workout',
      name: 'Body in Motion',
      detail: 'Logged a workout session',
      unlocked: workoutDays >= 1,
    },
    {
      id: 'b_budget_check',
      name: 'Financial Awareness',
      detail: 'Recorded your first wallet transaction',
      unlocked: archive.wallet.transactions.length >= 1,
    },
    {
      id: 'b_streak_3',
      name: '3-Day Momentum',
      detail: 'Maintained a 3-day active streak',
      unlocked: activeStreakDays >= 3,
    },
    {
      id: 'b_level_5',
      name: 'D-Rank Promotion',
      detail: 'Reached Level 5 through accumulated real XP',
      unlocked: level >= 5,
    },
  ];

  const academicPercent =
    totalChapters > 0 ? Math.round((completedChapters / totalChapters) * 100) : 0;

  return {
    level,
    totalXp,
    xpIntoLevel: remaining,
    xpForNextLevel,
    progressPercent,
    rank,
    activeStreakDays,
    studyStreakDays,
    workoutDaysThisWeek,
    stats,
    titles,
    equippedTitle,
    badges,
    xpBreakdown,
    dailyQuestCompletion: {
      completed: completedDailyToday.length,
      total: archive.dailyQuests.length,
    },
    academicCompletion: {
      completedChapters,
      totalChapters,
      percent: academicPercent,
    },
  };
}
