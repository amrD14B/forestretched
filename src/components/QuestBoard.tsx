import { useState, type FC, type FormEvent } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Edit3,
  History,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  HistoricalQuestRecord,
  MainQuest,
  QuestCategory,
  QuestDifficulty,
  QuestItem,
  QuestScope,
} from '../types';
import { formatDisplayDate, makeId, todayIso } from '../utils/storage';

interface QuestBoardProps {
  mainQuest: MainQuest;
  dailyQuests: QuestItem[];
  persistentQuests: QuestItem[];
  questHistory: HistoricalQuestRecord[];
  onUpdateMainQuest: (mq: MainQuest) => void;
  onUpdateDailyQuests: (qs: QuestItem[]) => void;
  onUpdatePersistentQuests: (qs: QuestItem[]) => void;
  onNotify: (text: string, type?: 'info' | 'success' | 'error') => void;
  compactOverview?: boolean;
}

const DIFF_COLORS: Record<QuestDifficulty, string> = {
  Easy: '#34d399',
  Normal: '#38bdf8',
  Hard: '#f59e0b',
  Trial: '#c084fc',
};

export const QuestBoard: FC<QuestBoardProps> = ({
  mainQuest,
  dailyQuests,
  persistentQuests,
  questHistory,
  onUpdateMainQuest,
  onUpdateDailyQuests,
  onUpdatePersistentQuests,
  onNotify,
  compactOverview = false,
}) => {
  const [tab, setTab] = useState<'daily' | 'persistent' | 'history'>('daily');
  const [creating, setCreating] = useState(false);
  const [editingMain, setEditingMain] = useState(false);
  const [completingQuest, setCompletingQuest] = useState<{
    scope: 'daily' | 'persistent';
    quest: QuestItem;
  } | null>(null);
  const [evidenceInput, setEvidenceInput] = useState('');

  // New quest form state
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newCat, setNewCat] = useState<QuestCategory>('academic');
  const [newDiff, setNewDiff] = useState<QuestDifficulty>('Normal');
  const [newXp, setNewXp] = useState('35');
  const [newScope, setNewScope] = useState<QuestScope>('daily');

  // Main quest editor state
  const [mqTitle, setMqTitle] = useState(mainQuest.title);
  const [mqSubtitle, setMqSubtitle] = useState(mainQuest.subtitle);
  const [mqNewObj, setMqNewObj] = useState('');

  const mainDoneCount = mainQuest.objectives.filter((o) => o.completed).length;
  const mainAllDone = mainQuest.objectives.length > 0 && mainDoneCount === mainQuest.objectives.length;

  const toggleMainObjective = (objId: string) => {
    const nextObjs = mainQuest.objectives.map((o) =>
      o.id === objId ? { ...o, completed: !o.completed } : o,
    );
    const nowAllDone = nextObjs.length > 0 && nextObjs.every((o) => o.completed);
    onUpdateMainQuest({
      ...mainQuest,
      objectives: nextObjs,
      completedAt: nowAllDone ? new Date().toISOString() : undefined,
    });
    if (nowAllDone) {
      onNotify(`MAIN QUEST CLEARED: ${mainQuest.title}`, 'success');
    }
  };

  const saveMainQuestConfig = (e: FormEvent) => {
    e.preventDefault();
    if (!mqTitle.trim()) return;
    onUpdateMainQuest({
      ...mainQuest,
      title: mqTitle.trim(),
      subtitle: mqSubtitle.trim(),
      xpReward: 0,
    });
    setEditingMain(false);
    onNotify('Main Quest configuration updated.', 'success');
  };

  const addMainObjective = () => {
    if (!mqNewObj.trim()) return;
    onUpdateMainQuest({
      ...mainQuest,
      objectives: [
        ...mainQuest.objectives,
        { id: makeId('mq_obj'), label: mqNewObj.trim(), completed: false },
      ],
    });
    setMqNewObj('');
  };

  const removeMainObjective = (id: string) => {
    onUpdateMainQuest({
      ...mainQuest,
      objectives: mainQuest.objectives.filter((o) => o.id !== id),
    });
  };

  const handleCreateQuest = (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const xpVal = Math.max(5, Math.min(500, Number(newXp) || 30));
    const item: QuestItem = {
      id: makeId('q'),
      title: newTitle.trim(),
      description: newDesc.trim(),
      category: newCat,
      difficulty: newDiff,
      xpReward: xpVal,
      scope: newScope,
      date: todayIso(),
      status: 'active',
      isCustom: true,
    };

    if (newScope === 'daily') {
      // Prevent duplicates by title
      if (dailyQuests.some((q) => q.title.toLowerCase() === item.title.toLowerCase())) {
        onNotify('A daily quest with that title already exists today.', 'error');
        return;
      }
      onUpdateDailyQuests([...dailyQuests, item]);
    } else {
      onUpdatePersistentQuests([item, ...persistentQuests]);
    }

    setNewTitle('');
    setNewDesc('');
    setCreating(false);
    onNotify(`Added ${newScope === 'daily' ? 'Daily' : newScope === 'weekly' ? 'Weekly' : 'Long-Term'} Quest.`, 'success');
  };

  const confirmCompleteQuest = (e: FormEvent) => {
    e.preventDefault();
    if (!completingQuest) return;
    const { scope, quest } = completingQuest;
    const updated: QuestItem = {
      ...quest,
      status: 'completed',
      completedAt: new Date().toISOString(),
      evidence: evidenceInput.trim() || 'Completed and verified',
    };
    if (scope === 'daily') {
      onUpdateDailyQuests(dailyQuests.map((q) => (q.id === quest.id ? updated : q)));
    } else {
      onUpdatePersistentQuests(persistentQuests.map((q) => (q.id === quest.id ? updated : q)));
    }
    onNotify(`Quest Cleared: "${quest.title}" (+${quest.xpReward} XP)`, 'success');
    setCompletingQuest(null);
    setEvidenceInput('');
  };

  const reopenQuest = (scope: 'daily' | 'persistent', quest: QuestItem) => {
    const updated: QuestItem = { ...quest, status: 'active', completedAt: undefined };
    if (scope === 'daily') {
      onUpdateDailyQuests(dailyQuests.map((q) => (q.id === quest.id ? updated : q)));
    } else {
      onUpdatePersistentQuests(persistentQuests.map((q) => (q.id === quest.id ? updated : q)));
    }
  };

  const deleteQuest = (scope: 'daily' | 'persistent', id: string) => {
    if (scope === 'daily') {
      onUpdateDailyQuests(dailyQuests.filter((q) => q.id !== id));
    } else {
      onUpdatePersistentQuests(persistentQuests.filter((q) => q.id !== id));
    }
    onNotify('Quest removed.', 'info');
  };

  return (
    <div className="space-y-5">
      {/* MAIN QUEST CARD */}
      <section className="system-frame rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-mono-code uppercase tracking-[0.2em] font-semibold" style={{ color: 'var(--accent)' }}>
                [ MAIN QUEST ]
              </span>
              {mainAllDone && (
                <span
                  className="text-[10px] font-mono-code uppercase px-2 py-0.5 rounded-full font-semibold"
                  style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  CLEARED
                </span>
              )}
            </div>
            <h3 className="font-display text-xl sm:text-2xl font-bold mt-1">{mainQuest.title}</h3>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              {mainQuest.subtitle}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono-code px-2.5 py-1 rounded-lg border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--accent)' }}>
              {mainDoneCount}/{mainQuest.objectives.length} objectives
            </span>
            <button
              type="button"
              onClick={() => {
                setMqTitle(mainQuest.title);
                setMqSubtitle(mainQuest.subtitle);
                setEditingMain((v) => !v);
              }}
              className="btn-ghost text-xs px-2.5 py-1.5"
              title="Configure Main Quest"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {editingMain && (
          <form
            onSubmit={saveMainQuestConfig}
            className="rounded-xl p-4 border space-y-3"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input value={mqTitle} onChange={(e) => setMqTitle(e.target.value)} className="input-field sm:col-span-2" placeholder="Main Quest Title" />
            </div>
            <input value={mqSubtitle} onChange={(e) => setMqSubtitle(e.target.value)} className="input-field" placeholder="Description" />
            <div className="flex gap-2">
              <input value={mqNewObj} onChange={(e) => setMqNewObj(e.target.value)} className="input-field flex-1" placeholder="Add new main quest objective..." />
              <button type="button" onClick={addMainObjective} className="btn-ghost shrink-0">
                <Plus className="w-4 h-4" /> Add
              </button>
            </div>
            <div className="flex gap-2">
              <button type="submit" className="btn-primary text-xs">Save Main Quest</button>
              <button type="button" onClick={() => setEditingMain(false)} className="btn-ghost text-xs">Close</button>
            </div>
          </form>
        )}

        <div className="space-y-2">
          {mainQuest.objectives.map((obj) => (
            <div
              key={obj.id}
              className="flex items-center justify-between gap-3 p-3 rounded-xl border transition"
              style={{
                backgroundColor: obj.completed ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                borderColor: obj.completed ? 'var(--border-strong)' : 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => toggleMainObjective(obj.id)}
                className="flex items-center gap-3 text-left flex-1 min-w-0"
              >
                {obj.completed ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
                ) : (
                  <Circle className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
                )}
                <span className={`text-sm ${obj.completed ? 'line-through opacity-80' : ''}`}>
                  {obj.label}
                </span>
              </button>
              {editingMain && (
                <button
                  type="button"
                  onClick={() => removeMainObjective(obj.id)}
                  className="p-1 text-xs opacity-70 hover:opacity-100"
                  style={{ color: 'var(--danger)' }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* DAILY / PERSISTENT / HISTORY QUESTS */}
      <section className="surface-card rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {([
              { id: 'daily', label: `Daily (${dailyQuests.filter((q) => q.status === 'completed').length}/${dailyQuests.length})` },
              { id: 'persistent', label: `Weekly & Long-Term (${persistentQuests.length})` },
              { id: 'history', label: `History (${questHistory.length})` },
            ] as const).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className="px-3 py-1.5 rounded-lg text-xs font-mono-code border transition"
                style={{
                  backgroundColor: tab === t.id ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  borderColor: tab === t.id ? 'var(--border-strong)' : 'var(--border-subtle)',
                  color: tab === t.id ? 'var(--accent)' : 'var(--text-secondary)',
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          <button type="button" onClick={() => setCreating((v) => !v)} className="btn-ghost text-xs">
            <Plus className="w-3.5 h-3.5" /> Custom Quest
          </button>
        </div>

        {creating && (
          <form
            onSubmit={handleCreateQuest}
            className="rounded-xl p-4 border space-y-3"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Quest title..." className="input-field" required />
              <input value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Concrete completion criteria..." className="input-field" />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <select value={newScope} onChange={(e) => setNewScope(e.target.value as QuestScope)} className="input-field text-xs">
                <option value="daily">Daily Quest</option>
                <option value="weekly">Weekly Quest</option>
                <option value="long_term">Long-Term Quest</option>
              </select>
              <select value={newCat} onChange={(e) => setNewCat(e.target.value as QuestCategory)} className="input-field text-xs">
                <option value="academic">Academic</option>
                <option value="physical">Physical</option>
                <option value="personal">Personal</option>
                <option value="financial">Financial</option>
              </select>
              <select value={newDiff} onChange={(e) => setNewDiff(e.target.value as QuestDifficulty)} className="input-field text-xs">
                <option value="Easy">Easy</option>
                <option value="Normal">Normal</option>
                <option value="Hard">Hard</option>
                <option value="Trial">Trial</option>
              </select>
              <input type="number" min={5} max={500} value={newXp} onChange={(e) => setNewXp(e.target.value)} className="input-field text-xs font-mono-code" placeholder="XP" />
            </div>
            <div className="flex gap-2">
              <button type="submit" className="btn-primary text-xs">Add Quest</button>
              <button type="button" onClick={() => setCreating(false)} className="btn-ghost text-xs">Cancel</button>
            </div>
          </form>
        )}

        {tab === 'daily' && (
          <div className="space-y-2.5">
            <p className="text-[11px] font-mono-code flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
              <Clock className="w-3.5 h-3.5" />
              Refreshes every 24 hours at local midnight ({todayIso()}). Missed quests are archived honestly with zero XP penalty.
            </p>
            {(compactOverview ? dailyQuests.slice(0, 6) : dailyQuests).map((q) => {
              const done = q.status === 'completed';
              return (
                <div
                  key={q.id}
                  className="quest-card flex items-start justify-between gap-3 p-3.5 rounded-xl border"
                  data-rarity={q.difficulty}
                  data-done={done}
                  style={{
                    backgroundColor: done ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                    borderColor: done ? 'var(--border-strong)' : 'var(--border-subtle)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      done
                        ? reopenQuest('daily', q)
                        : (setCompletingQuest({ scope: 'daily', quest: q }), setEvidenceInput(q.evidence ?? ''))
                    }
                    className="flex items-start gap-3 text-left flex-1 min-w-0"
                  >
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--accent)' }} />
                    ) : (
                      <Circle className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-sm font-medium ${done ? 'line-through opacity-75' : ''}`}>
                          {q.title}
                        </span>
                        <span
                          className="text-[10px] font-mono-code uppercase px-1.5 py-0.5 rounded"
                          style={{
                            color: DIFF_COLORS[q.difficulty],
                            backgroundColor: `${DIFF_COLORS[q.difficulty]}1a`,
                          }}
                        >
                          {q.category} · {q.difficulty}
                        </span>
                      </div>
                      {q.description && (
                        <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                          {q.description}
                        </p>
                      )}
                      {done && q.evidence && (
                        <p className="text-[11px] font-mono-code mt-1" style={{ color: 'var(--accent)' }}>
                          Evidence: {q.evidence}
                        </p>
                      )}
                    </div>
                  </button>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-mono-code font-semibold" style={{ color: 'var(--accent)' }}>
                      +{q.xpReward} XP
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteQuest('daily', q.id)}
                      className="p-1 rounded hover:bg-white/5"
                      style={{ color: 'var(--text-muted)' }}
                      title="Remove quest"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {tab === 'persistent' && (
          <div className="space-y-2.5">
            {persistentQuests.length === 0 ? (
              <p className="text-sm py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                No weekly or long-term quests yet. Add one with Custom Quest above.
              </p>
            ) : (
              persistentQuests.map((q) => {
                const done = q.status === 'completed';
                return (
                  <div
                    key={q.id}
                    className="quest-card flex items-start justify-between gap-3 p-3.5 rounded-xl border"
                  data-rarity={q.difficulty}
                  data-done={done}
                    style={{
                      backgroundColor: done ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: done ? 'var(--border-strong)' : 'var(--border-subtle)',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        done
                          ? reopenQuest('persistent', q)
                          : (setCompletingQuest({ scope: 'persistent', quest: q }), setEvidenceInput(q.evidence ?? ''))
                      }
                      className="flex items-start gap-3 text-left flex-1 min-w-0"
                    >
                      {done ? (
                        <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--accent)' }} />
                      ) : (
                        <Sparkles className="w-4 h-4 mt-0.5 shrink-0" style={{ color: DIFF_COLORS[q.difficulty] }} />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className={`text-sm font-medium ${done ? 'line-through opacity-75' : ''}`}>
                            {q.title}
                          </span>
                          <span className="text-[10px] font-mono-code uppercase px-1.5 py-0.5 rounded bg-white/5" style={{ color: 'var(--text-muted)' }}>
                            {q.scope === 'weekly' ? 'Weekly' : 'Long-Term'}
                          </span>
                        </div>
                        <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                          {q.description}
                        </p>
                        {done && q.evidence && (
                          <p className="text-[11px] font-mono-code mt-1" style={{ color: 'var(--accent)' }}>
                            Evidence: {q.evidence}
                          </p>
                        )}
                      </div>
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-mono-code font-semibold" style={{ color: 'var(--accent)' }}>
                        +{q.xpReward} XP
                      </span>
                      <button
                        type="button"
                        onClick={() => deleteQuest('persistent', q.id)}
                        className="p-1 rounded hover:bg-white/5"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'history' && (
          <div className="space-y-2 max-h-[360px] overflow-y-auto pr-1">
            {questHistory.length === 0 ? (
              <div className="py-8 text-center space-y-1">
                <History className="w-5 h-5 mx-auto" style={{ color: 'var(--text-muted)' }} />
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Historical quest logs appear automatically when a day rolls over. Both completed and missed quests are preserved here.
                </p>
              </div>
            ) : (
              questHistory.map((h) => (
                <div
                  key={`${h.id}_${h.date}`}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border text-xs"
                  style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-code text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {formatDisplayDate(h.date)}
                      </span>
                      <span
                        className="text-[10px] font-mono-code uppercase px-1.5 py-0.5 rounded"
                        style={{
                          backgroundColor: h.status === 'completed' ? 'rgba(52,211,153,0.16)' : 'rgba(248,113,113,0.14)',
                          color: h.status === 'completed' ? '#34d399' : '#f87171',
                        }}
                      >
                        {h.status}
                      </span>
                    </div>
                    <p className="text-sm font-medium truncate mt-0.5">{h.title}</p>
                    {h.evidence && (
                      <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                        {h.evidence}
                      </p>
                    )}
                  </div>
                  <span className="font-mono-code shrink-0" style={{ color: h.status === 'completed' ? 'var(--accent)' : 'var(--text-muted)' }}>
                    {h.status === 'completed' ? `+${h.xpReward} XP` : '0 XP'}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* Evidence Verification Modal */}
      {completingQuest && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setCompletingQuest(null)}
        >
          <form
            onSubmit={confirmCompleteQuest}
            className="system-frame w-full max-w-md rounded-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono-code uppercase tracking-widest inline-flex items-center gap-1.5" style={{ color: 'var(--accent)' }}>
                <ShieldAlert className="w-4 h-4" />
                VERIFY COMPLETION
              </span>
              <button type="button" onClick={() => setCompletingQuest(null)} className="p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <h4 className="font-display text-lg font-semibold">{completingQuest.quest.title}</h4>
              <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                Record brief evidence of what you actually accomplished (+{completingQuest.quest.xpReward} XP).
              </p>
            </div>
            <textarea
              rows={3}
              required
              value={evidenceInput}
              onChange={(e) => setEvidenceInput(e.target.value)}
              placeholder="e.g. Finished Chapter 4 notes & 5 practice problems, or walked 2.5 km around campus..."
              className="input-field"
              autoFocus
            />
            <div className="flex gap-2">
              <button type="submit" className="btn-primary flex-1">
                Confirm & Claim +{completingQuest.quest.xpReward} XP
              </button>
              <button type="button" onClick={() => setCompletingQuest(null)} className="btn-ghost">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
