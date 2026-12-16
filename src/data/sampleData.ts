import type { AcademicSubject, ArchiveData, PhysicalProfile } from '../types';
import {
  generateDailyQuestsForDate,
  generateMainQuestForDate,
  todayIsoLocal,
} from '../utils/quests';

export function createDefaultPhysicalProfile(): PhysicalProfile {
  return {
    age: 22,
    heightCm: 172,
    startingWeightKg: 82,
    currentWeightKg: 82,
    targetWeightKg: 70,
    targetLabel: 'Before Eid al-Fitr 2027',
    waistCm: undefined,
    dailyWalkTargetKm: 2,
    routine: [
      'Walking: 2–3 km daily',
      'Push-ups: 2 sets × 20 reps',
      'Biceps curls: 2 sets × 20 reps (6 kg dumbbells)',
      'E-bike: University commute',
    ],
    workoutFrequency: '3–5 days per week',
    weightHistory: [],
  };
}

export function createDefaultSubjects(): AcademicSubject[] {
  return [
    {
      id: 'subj_java',
      name: 'Java Programming',
      code: 'CS-JAVA',
      description: 'Core Java language, OOP, collections, concurrency, and software engineering.',
      dailyTargetChapters: 1,
      chapters: [],
    },
    {
      id: 'subj_discrete',
      name: 'Discrete Mathematics',
      code: 'CS-DM',
      description: 'Logic, proofs, set theory, combinatorics, graph theory, and discrete structures.',
      dailyTargetChapters: 1,
      chapters: [],
    },
    {
      id: 'subj_prob',
      name: 'Probability',
      code: 'CS-PROB',
      description: 'Probability spaces, random variables, distributions, expectation, and inference.',
      dailyTargetChapters: 1,
      chapters: [],
    },
  ];
}

/**
 * Clean Level 1 · 0 XP initial state tailored to the user's real profile.
 * Zero fake XP, zero pre-earned achievements, zero stock placeholder photos.
 */
export function createInitialArchive(): ArchiveData {
  const today = todayIsoLocal();
  const physicalProfile = createDefaultPhysicalProfile();
  const subjects = createDefaultSubjects();

  return {
    version: 4,
    theme: 'hologram',
    equippedTitleId: 'awakened',
    coreAuraMode: 'cyan',
    lastQuestDate: today,
    profile: {
      name: 'Player',
      headline: 'Computer Science & Technology student building real discipline, day by day.',
      about:
        'Forestretched is my personal operating system — tracking real academic mastery, physical consistency, finances, and personal growth.',
      photoUrl: '',
      interests: ['Computer Science & Technology', 'Java', 'Discrete Mathematics', 'Probability'],
      values: ['Honest progression', 'Daily consistency', 'Deep focus'],
      ambitions: ['Reach 70 kg before Eid al-Fitr 2027', 'Master core CS fundamentals'],
      enjoyments: [],
      descriptions: '',
      goals: [
        {
          id: 'goal_weight_2027',
          title: 'Reach target weight of 70 kg before Eid al-Fitr 2027',
          category: 'Physical',
          achieved: false,
        },
      ],
    },
    physicalProfile,
    activityLogs: [],
    subjects,
    studySessions: [],
    mainQuest: generateMainQuestForDate(today, subjects),
    dailyQuests: generateDailyQuestsForDate(today, subjects, physicalProfile),
    persistentQuests: [
      {
        id: 'pq_weekly_workouts',
        title: 'Complete 3–5 workouts this week',
        description: 'Push-ups (2×20) & Biceps curls (2×20, 6 kg) logged across 3–5 days.',
        category: 'physical',
        difficulty: 'Normal',
        xpReward: 100,
        scope: 'weekly',
        date: today,
        status: 'active',
      },
      {
        id: 'pq_weekly_review',
        title: 'Write this week’s reflection review',
        description: 'Summarize what happened, what you learned, and one lesson to carry forward.',
        category: 'personal',
        difficulty: 'Normal',
        xpReward: 90,
        scope: 'weekly',
        date: today,
        status: 'active',
      },
      {
        id: 'pq_longterm_cut',
        title: 'Target Weight Milestone: 82 kg → 70 kg',
        description: 'Before Eid al-Fitr 2027. Tracked honestly through dated weight logs.',
        category: 'physical',
        difficulty: 'Trial',
        xpReward: 500,
        scope: 'long_term',
        date: today,
        status: 'active',
      },
    ],
    questHistory: [],
    wallet: {
      currency: 'CNY',
      openingBalance: 3000,
      monthlyBudget: 850,
      transactions: [],
    },
    dailyEntries: [],
    weeks: [],
    memories: [],
  };
}
