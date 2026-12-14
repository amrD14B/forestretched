import { useMemo, useState, type FC, type FormEvent } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  AcademicChapter,
  AcademicSubject,
  ChapterStatus,
  StudySessionLog,
} from '../types';
import { formatDisplayDate, makeId, todayIso } from '../utils/storage';

interface AcademicModuleProps {
  subjects: AcademicSubject[];
  studySessions: StudySessionLog[];
  studyStreakDays: number;
  onUpdateSubjects: (subjects: AcademicSubject[]) => void;
  onLogStudySession: (session: StudySessionLog) => void;
  onNotify: (text: string, type?: 'info' | 'success' | 'error') => void;
}

const STATUS_LABELS: Record<ChapterStatus, { label: string; color: string }> = {
  not_started: { label: 'Not Started', color: '#94a3b8' },
  in_progress: { label: 'In Progress', color: '#38bdf8' },
  completed: { label: 'Completed', color: '#34d399' },
};

export const AcademicModule: FC<AcademicModuleProps> = ({
  subjects,
  studySessions,
  studyStreakDays,
  onUpdateSubjects,
  onLogStudySession,
  onNotify,
}) => {
  const [activeSubjectId, setActiveSubjectId] = useState<string>(subjects[0]?.id ?? '');
  const [addingSubject, setAddingSubject] = useState(false);
  const [subjName, setSubjName] = useState('');
  const [subjCode, setSubjCode] = useState('');
  const [subjDesc, setSubjDesc] = useState('');

  // New chapter form
  const [chTitle, setChTitle] = useState('');
  const [chDeadline, setChDeadline] = useState('');
  const [chSubtasksRaw, setChSubtasksRaw] = useState('');

  // Active chapter note/subtask editing
  const [expandedChapterId, setExpandedChapterId] = useState<string | null>(null);
  const [newTaskInput, setNewTaskInput] = useState('');

  const activeSubject = subjects.find((s) => s.id === activeSubjectId) ?? subjects[0] ?? null;

  const overallStats = useMemo(() => {
    let total = 0;
    let done = 0;
    let inProg = 0;
    subjects.forEach((s) => {
      total += s.chapters.length;
      s.chapters.forEach((c) => {
        if (c.status === 'completed') done++;
        if (c.status === 'in_progress') inProg++;
      });
    });
    return { total, done, inProg, pct: total > 0 ? Math.round((done / total) * 100) : 0 };
  }, [subjects]);

  const addSubject = (e: FormEvent) => {
    e.preventDefault();
    if (!subjName.trim()) return;
    const created: AcademicSubject = {
      id: makeId('subj'),
      name: subjName.trim(),
      code: subjCode.trim().toUpperCase() || 'CS-MOD',
      description: subjDesc.trim(),
      dailyTargetChapters: 1,
      chapters: [],
    };
    onUpdateSubjects([...subjects, created]);
    setActiveSubjectId(created.id);
    setSubjName('');
    setSubjCode('');
    setSubjDesc('');
    setAddingSubject(false);
    onNotify(`Added subject: ${created.name}`, 'success');
  };

  const updateSubject = (id: string, updater: (s: AcademicSubject) => AcademicSubject) => {
    onUpdateSubjects(subjects.map((s) => (s.id === id ? updater(s) : s)));
  };

  const addChapter = (e: FormEvent) => {
    e.preventDefault();
    if (!activeSubject || !chTitle.trim()) return;
    const tasks = chSubtasksRaw
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean)
      .map((title) => ({ id: makeId('task'), title, completed: false }));

    const chapter: AcademicChapter = {
      id: makeId('ch'),
      title: chTitle.trim(),
      status: 'not_started',
      notes: '',
      learnedSummary: '',
      deadline: chDeadline || undefined,
      tasks,
      updatedAt: new Date().toISOString(),
    };

    updateSubject(activeSubject.id, (s) => ({
      ...s,
      chapters: [...s.chapters, chapter],
    }));
    setChTitle('');
    setChDeadline('');
    setChSubtasksRaw('');
    setExpandedChapterId(chapter.id);
    onNotify(`Added chapter "${chapter.title}" to ${activeSubject.name}`, 'success');
  };

  const setChapterStatus = (chapter: AcademicChapter, nextStatus: ChapterStatus) => {
    if (!activeSubject) return;
    const nowIso = todayIso();
    const wasCompleted = chapter.status === 'completed';

    updateSubject(activeSubject.id, (s) => ({
      ...s,
      chapters: s.chapters.map((c) =>
        c.id === chapter.id
          ? {
              ...c,
              status: nextStatus,
              completedDate: nextStatus === 'completed' ? c.completedDate ?? nowIso : undefined,
              updatedAt: new Date().toISOString(),
            }
          : c,
      ),
    }));

    if (nextStatus === 'completed' && !wasCompleted) {
      onLogStudySession({
        id: makeId('study'),
        date: nowIso,
        subjectId: activeSubject.id,
        subjectName: activeSubject.name,
        chapterTitle: chapter.title,
        learned: chapter.learnedSummary.trim() || chapter.notes.trim() || 'Completed chapter milestone.',
        createdAt: new Date().toISOString(),
      });
      onNotify(`Chapter Completed: "${chapter.title}" (+60 XP, +INT)`, 'success');
    }
  };

  const updateChapterField = (
    chapterId: string,
    patch: Partial<Pick<AcademicChapter, 'notes' | 'learnedSummary' | 'deadline'>>,
  ) => {
    if (!activeSubject) return;
    updateSubject(activeSubject.id, (s) => ({
      ...s,
      chapters: s.chapters.map((c) =>
        c.id === chapterId ? { ...c, ...patch, updatedAt: new Date().toISOString() } : c,
      ),
    }));
  };

  const addSubtask = (chapterId: string) => {
    if (!activeSubject || !newTaskInput.trim()) return;
    updateSubject(activeSubject.id, (s) => ({
      ...s,
      chapters: s.chapters.map((c) =>
        c.id === chapterId
          ? {
              ...c,
              status: c.status === 'not_started' ? 'in_progress' : c.status,
              tasks: [...c.tasks, { id: makeId('task'), title: newTaskInput.trim(), completed: false }],
              updatedAt: new Date().toISOString(),
            }
          : c,
      ),
    }));
    setNewTaskInput('');
  };

  const toggleSubtask = (chapter: AcademicChapter, taskId: string) => {
    if (!activeSubject) return;
    const today = todayIso();
    updateSubject(activeSubject.id, (s) => ({
      ...s,
      chapters: s.chapters.map((c) => {
        if (c.id !== chapter.id) return c;
        const nextTasks = c.tasks.map((t) =>
          t.id === taskId
            ? { ...t, completed: !t.completed, completedDate: !t.completed ? today : undefined }
            : t,
        );
        return {
          ...c,
          status: c.status === 'not_started' ? 'in_progress' : c.status,
          tasks: nextTasks,
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
  };

  const deleteChapter = (chapterId: string) => {
    if (!activeSubject) return;
    updateSubject(activeSubject.id, (s) => ({
      ...s,
      chapters: s.chapters.filter((c) => c.id !== chapterId),
    }));
    onNotify('Chapter removed.', 'info');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono-code uppercase tracking-widest" style={{ color: 'var(--accent)' }}>
            Academic System · CS & Technology
          </p>
          <h2 className="font-display text-3xl font-semibold mt-1">Learning & Chapter Mastery</h2>
        </div>
        <button type="button" onClick={() => setAddingSubject((v) => !v)} className="btn-primary">
          <Plus className="w-4 h-4" /> Add Subject
        </button>
      </div>

      {/* Top Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="surface-card rounded-2xl p-4">
          <p className="text-[10px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>Chapters Cleared</p>
          <p className="font-display text-2xl font-bold mt-1">{overallStats.done} / {overallStats.total}</p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-[10px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>Completion</p>
          <p className="font-display text-2xl font-bold mt-1" style={{ color: 'var(--accent)' }}>{overallStats.pct}%</p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-[10px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>In Progress</p>
          <p className="font-display text-2xl font-bold mt-1">{overallStats.inProg}</p>
        </div>
        <div className="surface-card rounded-2xl p-4">
          <p className="text-[10px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>Study Streak</p>
          <p className="font-display text-2xl font-bold mt-1 inline-flex items-center gap-1.5">
            <Flame className="w-5 h-5 text-amber-400" />
            {studyStreakDays}d
          </p>
        </div>
      </div>

      {addingSubject && (
        <form onSubmit={addSubject} className="surface-card rounded-2xl p-5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input value={subjName} onChange={(e) => setSubjName(e.target.value)} placeholder="Subject name" className="input-field" required />
            <input value={subjCode} onChange={(e) => setSubjCode(e.target.value)} placeholder="Code (e.g. CS-ALG)" className="input-field font-mono-code" />
            <input value={subjDesc} onChange={(e) => setSubjDesc(e.target.value)} placeholder="Short focus description" className="input-field" />
          </div>
          <div className="flex gap-2">
            <button type="submit" className="btn-primary text-xs">Save Subject</button>
            <button type="button" onClick={() => setAddingSubject(false)} className="btn-ghost text-xs">Cancel</button>
          </div>
        </form>
      )}

      {/* Subject Selector Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {subjects.map((subj) => {
          const done = subj.chapters.filter((c) => c.status === 'completed').length;
          const pct = subj.chapters.length > 0 ? Math.round((done / subj.chapters.length) * 100) : 0;
          const active = activeSubject?.id === subj.id;
          return (
            <button
              key={subj.id}
              type="button"
              onClick={() => setActiveSubjectId(subj.id)}
              className="text-left rounded-2xl p-4 border transition space-y-2.5"
              style={{
                backgroundColor: active ? 'var(--bg-elevated)' : 'var(--bg-surface)',
                borderColor: active ? 'var(--border-strong)' : 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono-code uppercase px-2 py-0.5 rounded" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
                  {subj.code}
                </span>
                <span className="text-xs font-mono-code" style={{ color: 'var(--text-secondary)' }}>
                  {pct}%
                </span>
              </div>
              <h3 className="font-display text-lg font-semibold">{subj.name}</h3>
              <div className="w-full h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--heat-0)' }}>
                <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: 'var(--accent)' }} />
              </div>
              <p className="text-[11px] font-mono-code" style={{ color: 'var(--text-muted)' }}>
                {done}/{subj.chapters.length} chapters completed
              </p>
            </button>
          );
        })}
      </div>

      {/* Active Subject Chapters */}
      {activeSubject && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <form onSubmit={addChapter} className="surface-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-semibold">
                  Add Chapter to {activeSubject.name}
                </h3>
                <span className="text-[11px] font-mono-code" style={{ color: 'var(--text-muted)' }}>
                  +60 XP on explicit completion
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <input
                  value={chTitle}
                  onChange={(e) => setChTitle(e.target.value)}
                  placeholder="Chapter title (e.g. Ch. 3 — Graph Theory)"
                  className="input-field sm:col-span-2"
                  required
                />
                <input
                  type="date"
                  value={chDeadline}
                  onChange={(e) => setChDeadline(e.target.value)}
                  className="input-field font-mono-code text-xs"
                  title="Optional deadline"
                />
              </div>
              <textarea
                rows={2}
                value={chSubtasksRaw}
                onChange={(e) => setChSubtasksRaw(e.target.value)}
                placeholder={`Optional: split large chapter into smaller study tasks (one per line)\ne.g. Read lecture notes\nSolve 10 exercises`}
                className="input-field text-xs"
              />
              <button type="submit" className="btn-primary text-xs">
                <Plus className="w-3.5 h-3.5" /> Add Chapter
              </button>
            </form>

            {activeSubject.chapters.length === 0 ? (
              <div className="surface-card rounded-2xl p-8 text-center space-y-2">
                <BookOpen className="w-6 h-6 mx-auto" style={{ color: 'var(--accent)' }} />
                <p className="text-sm font-medium">No chapters added for {activeSubject.name} yet.</p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Add your real syllabus chapters above and split heavy chapters into manageable study milestones.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {activeSubject.chapters.map((ch) => {
                  const expanded = expandedChapterId === ch.id;
                  const meta = STATUS_LABELS[ch.status];
                  const tasksDone = ch.tasks.filter((t) => t.completed).length;

                  return (
                    <div key={ch.id} className="surface-card rounded-2xl p-5 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setExpandedChapterId(expanded ? null : ch.id)}
                          className="text-left flex-1 min-w-0"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-display text-lg font-semibold">{ch.title}</span>
                            <span
                              className="text-[10px] font-mono-code uppercase px-2 py-0.5 rounded-full"
                              style={{ color: meta.color, backgroundColor: `${meta.color}1e` }}
                            >
                              {meta.label}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-3 text-[11px] font-mono-code mt-1" style={{ color: 'var(--text-muted)' }}>
                            {ch.tasks.length > 0 && <span>Sub-tasks: {tasksDone}/{ch.tasks.length}</span>}
                            {ch.deadline && <span>Deadline: {ch.deadline}</span>}
                            {ch.completedDate && <span>Completed: {formatDisplayDate(ch.completedDate)}</span>}
                          </div>
                        </button>

                        <div className="flex items-center gap-2">
                          <select
                            value={ch.status}
                            onChange={(e) => setChapterStatus(ch, e.target.value as ChapterStatus)}
                            className="input-field w-auto text-xs font-mono-code py-1.5"
                          >
                            <option value="not_started">Not Started</option>
                            <option value="in_progress">In Progress</option>
                            <option value="completed">Completed</option>
                          </select>
                          <button
                            type="button"
                            onClick={() => deleteChapter(ch.id)}
                            className="p-1.5 rounded-lg hover:bg-white/5"
                            style={{ color: 'var(--text-muted)' }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {expanded && (
                        <div className="pt-3 border-t space-y-4" style={{ borderColor: 'var(--border-subtle)' }}>
                          {/* Sub-tasks / milestones */}
                          <div className="space-y-2">
                            <p className="text-[11px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>
                              Chapter Breakdown / Sub-Tasks (+15 XP each)
                            </p>
                            <div className="flex gap-2">
                              <input
                                value={newTaskInput}
                                onChange={(e) => setNewTaskInput(e.target.value)}
                                placeholder="Add a smaller study milestone..."
                                className="input-field text-xs"
                              />
                              <button type="button" onClick={() => addSubtask(ch.id)} className="btn-ghost text-xs shrink-0">
                                <Plus className="w-3.5 h-3.5" /> Add
                              </button>
                            </div>
                            {ch.tasks.map((t) => (
                              <button
                                key={t.id}
                                type="button"
                                onClick={() => toggleSubtask(ch, t.id)}
                                className="w-full flex items-center gap-2.5 p-2.5 rounded-lg border text-left text-xs"
                                style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                              >
                                {t.completed ? (
                                  <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                                ) : (
                                  <Circle className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                                )}
                                <span className={t.completed ? 'line-through opacity-70' : ''}>{t.title}</span>
                              </button>
                            ))}
                          </div>

                          {/* What I learned & notes */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="text-[11px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>
                                What I Learned (Summary)
                              </label>
                              <textarea
                                rows={3}
                                value={ch.learnedSummary}
                                onChange={(e) => updateChapterField(ch.id, { learnedSummary: e.target.value })}
                                placeholder="Key takeaways in your own words..."
                                className="input-field text-xs"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>
                                Chapter Notes
                              </label>
                              <textarea
                                rows={3}
                                value={ch.notes}
                                onChange={(e) => updateChapterField(ch.id, { notes: e.target.value })}
                                placeholder="Formulas, code patterns, questions to review..."
                                className="input-field text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Study History Sidebar */}
          <div className="surface-card rounded-2xl p-5 space-y-3 h-fit">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4" style={{ color: 'var(--accent)' }} />
              <h3 className="font-display text-lg font-semibold">Study History</h3>
            </div>
            {studySessions.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Completed chapters are automatically logged here with your takeaways.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-1">
                {studySessions.slice(0, 20).map((sess) => (
                  <div
                    key={sess.id}
                    className="p-3 rounded-xl border space-y-1"
                    style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-center justify-between text-[10px] font-mono-code" style={{ color: 'var(--text-muted)' }}>
                      <span>{sess.subjectName}</span>
                      <span>{sess.date}</span>
                    </div>
                    <p className="text-xs font-medium">{sess.chapterTitle}</p>
                    <p className="text-[11px] line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                      {sess.learned}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
