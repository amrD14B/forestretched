import type {
  AcademicSubject,
  ArchiveData,
  HistoricalQuestRecord,
  MainQuest,
  PhysicalProfile,
  QuestItem,
} from '../types';

export function formatIsoDateLocal(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayIsoLocal(): string {
  return formatIsoDateLocal(new Date());
}

export function makeQuestId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function generateMainQuestForDate(
  date: string,
  subjects: AcademicSubject[],
  existingTemplate?: MainQuest,
): MainQuest {
  const coreSubjects = subjects.slice(0, 3);
  const objectives =
    coreSubjects.length > 0
      ? coreSubjects.map((subj) => {
          const nextUnfinished = subj.chapters.find((c) => c.status !== 'completed');
          const label = nextUnfinished
            ? `${subj.name}: ${nextUnfinished.title}`
            : `Complete 1 chapter or study milestone in ${subj.name}`;
          return {
            id: `mq_obj_${subj.id}_${date}`,
            label,
            subjectId: subj.id,
            completed: false,
          };
        })
      : [
          { id: `mq_obj_1_${date}`, label: 'Complete 1 Java Programming chapter or milestone', completed: false },
          { id: `mq_obj_2_${date}`, label: 'Complete 1 Discrete Mathematics chapter or milestone', completed: false },
          { id: `mq_obj_3_${date}`, label: 'Complete 1 Probability chapter or milestone', completed: false },
        ];

  return {
    title: existingTemplate?.title || "THE SCHOLAR'S TRIAL",
    subtitle:
      existingTemplate?.subtitle ||
      'Complete your planned academic chapters or study milestones and record what you learned.',
    date,
    xpReward: 0, // Main Quest is an aggregate objective; subject quests award XP once.
    objectives,
  };
}

export function generateDailyQuestsForDate(
  date: string,
  subjects: AcademicSubject[],
  physical: PhysicalProfile,
): QuestItem[] {
  const quests: QuestItem[] = [];

  // Academic daily quests from core subjects (up to 3)
  subjects.slice(0, 3).forEach((subj) => {
    const nextChapter = subj.chapters.find((c) => c.status !== 'completed');
    quests.push({
      id: `dq_acad_${subj.id}_${date}`,
      title: nextChapter
        ? `${subj.name}: ${nextChapter.title}`
        : `Complete 1 ${subj.name} chapter or milestone`,
      description: nextChapter
        ? `Work through "${nextChapter.title}" (or split it into sub-tasks) and record what you learned.`
        : `Add or complete a chapter in ${subj.name} and record your notes.`,
      category: 'academic',
      difficulty: 'Normal',
      xpReward: 40,
      scope: 'daily',
      date,
      status: 'active',
      linkedSubjectId: subj.id,
    });
  });

  // Walking is a daily activity quest. Strength training is tracked as a weekly
  // commitment so rest days are not treated as missed daily workouts.
  quests.push({
    id: `dq_walk_${date}`,
    title: `Walk at least ${physical.dailyWalkTargetKm || 2} km today`,
    description: 'Log your real walking distance and e-bike usage in Daily Activity.',
    category: 'physical',
    difficulty: 'Easy',
    xpReward: 25,
    scope: 'daily',
    date,
    status: 'active',
  });

  // Personal daily quest
  quests.push({
    id: `dq_journal_${date}`,
    title: 'Record your daily journal entry',
    description: 'Write what happened today, what you studied, and an honest reflection.',
    category: 'personal',
    difficulty: 'Easy',
    xpReward: 25,
    scope: 'daily',
    date,
    status: 'active',
  });

  // Financial daily quest
  quests.push({
    id: `dq_finance_${date}`,
    title: 'Log expenses or review today’s spending',
    description: 'Keep your CNY wallet accurate — record any purchases or confirm ¥0 spent.',
    category: 'financial',
    difficulty: 'Easy',
    xpReward: 20,
    scope: 'daily',
    date,
    status: 'active',
  });

  return quests;
}

/**
 * Checks if the local calendar date has rolled over since lastQuestDate.
 * Archives previous daily quests (preserving completed & missed records),
 * never deletes history, never penalizes XP, and generates fresh daily quests.
 */
export function rolloverDailyQuestsIfNeeded(archive: ArchiveData): {
  updated: ArchiveData;
  didReset: boolean;
} {
  const today = todayIsoLocal();
  if (archive.lastQuestDate === today && archive.dailyQuests.length > 0) {
    return { updated: archive, didReset: false };
  }

  const archivedEntries: HistoricalQuestRecord[] = [...archive.questHistory];
  const existingIds = new Set(archivedEntries.map((h) => h.id));

  // Archive any previous-day quests that are not already in questHistory
  for (const q of archive.dailyQuests) {
    if (q.date && q.date < today && !existingIds.has(q.id)) {
      archivedEntries.unshift({
        id: q.id,
        date: q.date,
        title: q.title,
        category: q.category,
        difficulty: q.difficulty,
        xpReward: q.xpReward,
        status: q.status === 'completed' ? 'completed' : 'missed',
        evidence: q.evidence,
      });
      existingIds.add(q.id);
    }
  }

  // Archive previous main quest if it was from an earlier date
  if (archive.mainQuest && archive.mainQuest.date && archive.mainQuest.date !== today) {
    const mqHistId = `mq_${archive.mainQuest.date}`;
    if (!existingIds.has(mqHistId)) {
      const allDone =
        archive.mainQuest.objectives.length > 0 &&
        archive.mainQuest.objectives.every((o) => o.completed);
      archivedEntries.unshift({
        id: mqHistId,
        date: archive.mainQuest.date,
        title: `[MAIN QUEST] ${archive.mainQuest.title}`,
        category: 'academic',
        difficulty: 'Trial',
        xpReward: 0,
        status: allDone ? 'completed' : 'missed',
        evidence: `${archive.mainQuest.objectives.filter((o) => o.completed).length}/${archive.mainQuest.objectives.length} objectives completed`,
      });
    }
  }

  // Keep future-dated custom daily quests intact; only today's generated quests are refreshed.
  const futureDaily = archive.dailyQuests.filter((q) => q.scope === 'daily' && q.date > today);
  const nextDaily = [
    ...generateDailyQuestsForDate(today, archive.subjects, archive.physicalProfile),
    ...futureDaily,
  ];
  const nextMain = generateMainQuestForDate(today, archive.subjects, archive.mainQuest);

  // Weekly quests renew at the start of a new local calendar week. Long-term
  // quests are never reset. This prevents a completed weekly workout target
  // from remaining permanently completed.
  const weekStart = (iso: string) => {
    const [y, m, d] = iso.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d);
    const weekday = dateObj.getDay();
    dateObj.setDate(dateObj.getDate() - ((weekday + 6) % 7));
    return formatIsoDateLocal(dateObj);
  };
  const nextPersistent = archive.persistentQuests.map((quest) => {
    if (quest.scope !== 'weekly' || weekStart(quest.date) === weekStart(today)) return quest;
    return {
      ...quest,
      date: today,
      status: 'active' as const,
      completedAt: undefined,
      evidence: undefined,
    };
  });

  return {
    didReset: archive.lastQuestDate !== today,
    updated: {
      ...archive,
      lastQuestDate: today,
      dailyQuests: nextDaily,
      mainQuest: nextMain,
      persistentQuests: nextPersistent,
      questHistory: archivedEntries,
    },
  };
}
