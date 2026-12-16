import { useEffect, useMemo, useState, type CSSProperties, type FC } from 'react';
import {
  BookOpen,
  Check,
  CloudSun,
  Dumbbell,
  Footprints,
  Gift,
  ListChecks,
  MapPin,
  RotateCcw,
  Settings as SettingsIcon,
  ShieldAlert,
  Sparkles,
  Undo2,
  Wallet,
  Target,
  BookMarked,
  SlidersHorizontal,
  ChevronRight,
} from 'lucide-react';
import type { ArchiveData, PlanSettings, PlanTask, ToastMessage, PlayerSystemState } from '../types';
import { SYLLABUS } from '../data/syllabus';
import {
  completeTask,
  evaluateAuto,
  generateDay,
  getPlan,
  isMeasured,
  isRequired,
  missedRequired,
  pruneDays,
  resetProgress,
  subjectProgress,
  topicDone,
  undoTask,
} from '../utils/plan';
import {
  currentPosition,
  fetchDayWeather,
  searchPlace,
  type GeoPlace,
  type HourWeather,
} from '../utils/weather';
import { PenaltyVault } from './PenaltyVault';
import { computeWalletBalance } from '../utils/leveling';
import { WeatherTimeline } from './WeatherTimeline';

type Updater = (fn: (a: ArchiveData) => ArchiveData) => void;
type PlanTab = 'today' | 'fund' | 'syllabus' | 'vault' | 'settings';

interface PlanViewProps {
  archive: ArchiveData;
  today: string;
  onUpdateArchive: Updater;
  onNotify: (text: string, type?: ToastMessage['type']) => void;
  system: PlayerSystemState;
}

const TABS: Array<{ id: PlanTab; label: string; icon: typeof ListChecks }> = [
  { id: 'today', label: 'Today', icon: ListChecks },
  { id: 'fund', label: 'Reward Fund', icon: Gift },
  { id: 'syllabus', label: 'Syllabus', icon: BookOpen },
  { id: 'vault', label: 'Penalty Vault', icon: ShieldAlert },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

const KIND_ICON: Record<PlanTask['kind'], typeof BookOpen> = {
  study: BookOpen,
  review: RotateCcw,
  workout: Dumbbell,
  walk: Footprints,
  budget: Wallet,
  bonus: Sparkles,
};

export const PlanView: FC<PlanViewProps> = ({ archive, today, onUpdateArchive, onNotify, system }) => {
  const [tab, setTab] = useState<PlanTab>('today');
  const [taskFilter, setTaskFilter] = useState<'all' | 'open' | 'done' | 'study' | 'body' | 'money'>('all');
  const plan = getPlan(archive, today);
  const loc = plan.settings.location;

  /* ---------- weather ---------- */
  const [hours, setHours] = useState<HourWeather[] | null>(null);
  const [wx, setWx] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [wxTick, setWxTick] = useState(0);

  useEffect(() => {
    if (!loc) {
      setHours(null);
      setWx('idle');
      return;
    }
    let cancelled = false;
    setWx('loading');
    fetchDayWeather(loc.lat, loc.lon, today)
      .then((h) => {
        if (cancelled) return;
        setHours(h);
        setWx(h.length > 0 ? 'ready' : 'error');
      })
      .catch(() => {
        if (!cancelled) setWx('error');
      });
    return () => {
      cancelled = true;
    };
  }, [loc?.lat, loc?.lon, today, wxTick]);

  /* ---------- today's plan ---------- */
  const weatherSettled = !loc || wx === 'ready' || wx === 'error';
  const hasToday = !!plan.days[today];

  useEffect(() => {
    if (!weatherSettled || hasToday) return;
    onUpdateArchive((a) => {
      const p = getPlan(a, today);
      if (p.days[today]) return a;
      const day = generateDay(today, a, p, hours ?? undefined);
      return { ...a, plan: pruneDays({ ...p, days: { ...p.days, [today]: day } }, today) };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weatherSettled, hasToday, today]);

  const day = plan.days[today];
  const canRefresh = !!day && day.tasks.every((t) => isMeasured(t) || !t.done);

  const refreshDay = () => {
    onUpdateArchive((a) => {
      const p = getPlan(a, today);
      const fresh = generateDay(today, a, p, hours ?? undefined);
      return { ...a, plan: { ...p, days: { ...p.days, [today]: fresh } } };
    });
    onNotify('Today’s plan was rebuilt with the latest weather and progress.', 'info');
  };

  /* ---------- derived ---------- */
  const rows = useMemo(
    () =>
      (day?.tasks ?? []).map((t) => ({
        task: t,
        auto: isMeasured(t) ? evaluateAuto(t, today, archive, plan) : null,
      })),
    [day, today, archive, plan],
  );
  const doneCount = rows.filter((r) => (r.auto ? r.auto.ok : r.task.done)).length;
  const missing = day ? missedRequired(plan, today) : [];
  const photosAtRisk = plan.penaltyArmed
    ? Math.min(missing.length * plan.settings.penaltyPerMiss, plan.settings.penaltyDailyCap)
    : 0;


  const updateSettings = (patch: Partial<PlanSettings>) =>
    onUpdateArchive((a) => {
      const p = getPlan(a, today);
      return { ...a, plan: { ...p, settings: { ...p.settings, ...patch } } };
    });

  return (
    <div className="space-y-5">
      <section className="plan-command-deck system-frame">
        <div className="plan-command-copy">
          <div className="flex items-center gap-2">
            <span className="plan-live-dot" />
            <p className="ticker" style={{ color: 'var(--accent)' }}>FORESTRETCHED / TODAY</p>
          </div>
          <h3 className="font-display plan-title">DAILY<br/><span>PLAN</span></h3>
          <p className="plan-command-sub">{new Date(`${today}T12:00:00`).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</p>
          <div className="plan-command-pills">
            <span><Target className="w-3.5 h-3.5"/> TODAY'S PRIORITIES</span>
            <span><BookOpen className="w-3.5 h-3.5"/> {plan.settings.studyHours}H STUDY TARGET</span>
            <span><Check className="w-3.5 h-3.5"/> {doneCount}/{rows.length} CLEARED</span>
          </div>
          <div className="plan-command-metrics">
            <div><small>REMAINING MISSIONS</small><strong>{Math.max(0, rows.length - doneCount)}</strong></div>
            <div><small>REQUIRED TASKS</small><strong>{missing.length}</strong></div>
            <div><small>PHOTO RISK</small><strong>{plan.penaltyArmed ? photosAtRisk : 'OFF'}</strong></div>
          </div>
        </div>
        <div className="plan-core-column">
          <div className="plan-real-progress">
            <p className="ticker">TODAY'S PROGRESS</p>
            <strong>{rows.length ? Math.round(doneCount / rows.length * 100) : 0}<small>%</small></strong>
            <div className="plan-real-track"><i style={{width:`${rows.length ? doneCount / rows.length * 100 : 0}%`}}/></div>
            <p>{doneCount} of {rows.length} missions completed</p>
            <div className="plan-real-details">
              <span>{missing.length} required left</span>
              <span>{plan.penaltyArmed ? `${photosAtRisk} photos at risk` : 'Penalty system off'}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="plan-visual-diagnostics">
        <button type="button" onClick={() => setTab("syllabus")} className="plan-diagnostic-card plan-diagnostic-study plan-diagnostic-button" aria-label="Open syllabus">
          <img src="/assets/mission-control/study.png" alt="" />
          <div><small>ACADEMIC ENGINE</small><strong>{system.academicCompletion.percent}%</strong><span>{system.academicCompletion.completedChapters}/{system.academicCompletion.totalChapters} chapters cleared</span></div>
          <div className="plan-mini-track"><i style={{ width: `${system.academicCompletion.percent}%` }}/></div>
        </button>
        <button type="button" onClick={() => setTab("today")} className="plan-diagnostic-card plan-diagnostic-xp plan-diagnostic-button" aria-label="Open daily missions">
          <img src="/assets/mission-control/xp.png" alt="" />
          <div><small>EXPERIENCE</small><strong>{system.totalXp.toLocaleString()} XP</strong><span>Level {system.level} · {system.rank.label}</span></div>
          <div className="plan-mini-track"><i style={{ width: `${system.progressPercent}%` }}/></div>
        </button>
        <button type="button" onClick={() => setTab("fund")} className="plan-diagnostic-card plan-diagnostic-wallet plan-diagnostic-button" aria-label="Open reward fund">
          <img src="/assets/mission-control/wallet.png" alt="" />
          <div><small>RESOURCE RESERVE</small><strong>¥{computeWalletBalance(archive.wallet).toFixed(0)}</strong><span>Current wallet balance</span></div>
          <div className="plan-mini-track"><i style={{ width: `${Math.max(0, Math.min(100, computeWalletBalance(archive.wallet) / Math.max(1, archive.wallet.openingBalance) * 100))}%` }}/></div>
        </button>
      </section>

      <section className="plan-launchpad" aria-label="Quick launch">
        {[
          { id: 'today' as PlanTab, title: 'TODAY’S TASKS', sub: 'Check off what you finish', image: 'mission.png', tone: 'mint', icon: Target },
          { id: 'syllabus' as PlanTab, title: 'STUDY TRACKER', sub: 'Subjects & chapters', image: 'code.png', tone: 'blue', icon: BookMarked },
          { id: 'fund' as PlanTab, title: 'SAVINGS GOALS', sub: 'Things you want to buy', image: 'reward.png', tone: 'gold', icon: Gift },
          { id: 'vault' as PlanTab, title: 'PHOTO VAULT', sub: 'Review your stored photos', image: 'trophy.png', tone: 'red', icon: ShieldAlert },
          { id: 'settings' as PlanTab, title: 'SYSTEM SETUP', sub: 'Tune your protocol', image: 'calendar.png', tone: 'violet', icon: SlidersHorizontal },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} type="button" className={`plan-launch-card tone-${item.tone}`} onClick={() => setTab(item.id)}>
              <img src={`/assets/mission-control/${item.image}`} alt="" />
              <span className="plan-launch-icon"><Icon className="w-4 h-4"/></span>
              <span className="plan-launch-title">{item.title}</span>
              <span className="plan-launch-sub">{item.sub}</span>
              <ChevronRight className="plan-launch-arrow w-4 h-4"/>
            </button>
          );
        })}
      </section>

      <div className="monarch-tabs" role="tablist" aria-label="Plan sections">
        {TABS.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} data-active={tab === t.id} onClick={() => setTab(t.id)}>
              <Icon className="w-4 h-4" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'today' && (
        <div className="space-y-4">
          {loc && hours && wx === 'ready' && (
            <WeatherTimeline
              hours={hours}
              tasks={day?.tasks ?? []}
              wake={plan.settings.wake}
              sleep={plan.settings.sleep}
              placeName={loc.name}
              isToday
            />
          )}
          {loc && wx === 'loading' && (
            <div className="surface-card">
              <p className="ticker">loading weather…</p>
            </div>
          )}
          {loc && wx === 'error' && (
            <div className="surface-card">
              <p className="text-sm">The weather could not be loaded, so the walk is placed without it.</p>
              <button type="button" className="btn-ghost mt-2" onClick={() => setWxTick((n) => n + 1)}>
                Try again
              </button>
            </div>
          )}
          {!loc && (
            <div className="surface-card">
              <p className="text-sm">
                Add your location to get an hourly rain forecast, and the plan will put your walk in the driest window.
              </p>
              <button type="button" className="btn-primary mt-3" onClick={() => setTab('settings')}>
                <MapPin className="w-4 h-4 inline mr-1.5" />
                Set location
              </button>
            </div>
          )}

          <div className="surface-card">
            <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
              <p className="ticker" style={{ color: 'var(--accent)' }}>
                today’s schedule · changes every day
              </p>
              {canRefresh && wx !== 'loading' && (
                <button type="button" className="btn-ghost" onClick={refreshDay}>
                  <CloudSun className="w-4 h-4 inline mr-1.5" />
                  Refresh
                </button>
              )}
            </div>
            <div className="plan-filterbar">
              {[
                ['all', 'ALL', rows.length],
                ['open', 'OPEN', rows.filter((r) => !(r.auto ? r.auto.ok : r.task.done)).length],
                ['done', 'DONE', doneCount],
                ['study', 'STUDY', rows.filter((r) => r.task.kind === 'study' || r.task.kind === 'review').length],
                ['body', 'BODY', rows.filter((r) => r.task.kind === 'workout' || r.task.kind === 'walk').length],
                ['money', 'MONEY', rows.filter((r) => r.task.kind === 'budget').length],
              ].map(([id, label, count]) => (
                <button key={String(id)} type="button" data-active={taskFilter === id} onClick={() => setTaskFilter(id as typeof taskFilter)}>
                  {label}<b>{count}</b>
                </button>
              ))}
            </div>
            {!day ? (
              <p className="ticker">building today’s plan…</p>
            ) : (
              <ul className="plan-list">
                {rows.filter(({ task, auto }) => {
                  const isDone = auto ? auto.ok : task.done;
                  if (taskFilter === 'open') return !isDone;
                  if (taskFilter === 'done') return isDone;
                  if (taskFilter === 'study') return task.kind === 'study' || task.kind === 'review';
                  if (taskFilter === 'body') return task.kind === 'workout' || task.kind === 'walk';
                  if (taskFilter === 'money') return task.kind === 'budget';
                  return true;
                }).map(({ task, auto }) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    auto={auto}
                    required={plan.penaltyArmed && isRequired(task, plan)}
                    onComplete={(note) => onUpdateArchive((a) => completeTask(a, today, today, task.id, note))}
                    onUndo={() => onUpdateArchive((a) => undoTask(a, today, today, task.id))}
                  />
                ))}
              </ul>
            )}
          </div>
          <p className="ticker">
            study blocks give XP and mark the topic done · money tasks are checked from your Wallet · the plan is rebuilt fresh each day from where you actually are
          </p>
        </div>
      )}

      {tab === 'fund' && (
        <FundTab archive={archive} today={today} onUpdateArchive={onUpdateArchive} onNotify={onNotify} />
      )}

      {tab === 'syllabus' && <SyllabusTab archive={archive} today={today} onUpdateArchive={onUpdateArchive} />}

      {tab === 'vault' && <PenaltyVault plan={plan} today={today} onUpdateArchive={onUpdateArchive} onNotify={onNotify} />}

      {tab === 'settings' && (
        <SettingsTab
          settings={plan.settings}
          onChange={updateSettings}
          onResetProgress={() => {
            onUpdateArchive((a) => resetProgress(a, today));
            onNotify('Syllabus progress reset to the starting point.', 'info');
          }}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};

/* ==========================================================================
   SYLLABUS
   ========================================================================== */
interface SyllabusTabProps {
  archive: ArchiveData;
  today: string;
  onUpdateArchive: Updater;
}

const SyllabusTab: FC<SyllabusTabProps> = ({ archive, today, onUpdateArchive }) => {
  const plan = getPlan(archive, today);
  const summaries = subjectProgress(plan);
  const [selectedSubject, setSelectedSubject] = useState(SYLLABUS[0]?.id ?? '');
  const [showCompleted, setShowCompleted] = useState(true);
  const activeSubject = SYLLABUS.find((subject) => subject.id === selectedSubject) ?? SYLLABUS[0];
  const activeSummary = summaries.find((item) => item.subject.id === activeSubject?.id);
  const totalDone = summaries.reduce((sum, item) => sum + item.done, 0);
  const totalTopics = summaries.reduce((sum, item) => sum + item.total, 0);

  const toggleTopic = (topicId: string, done: boolean) => {
    onUpdateArchive((a) => {
      const current = getPlan(a, today);
      const progress = { ...current.progress, [topicId]: !done };
      const doneOn = { ...current.doneOn };
      if (done) delete doneOn[topicId];
      else doneOn[topicId] = today;
      return { ...a, plan: { ...current, progress, doneOn } };
    });
  };

  if (!activeSubject) {
    return <div className="surface-card"><p>No syllabus subjects are configured yet.</p></div>;
  }

  const visibleTopics = activeSubject.topics.filter((topic) => showCompleted || !topicDone(plan, topic.id));

  return (
    <div className="syllabus-dashboard space-y-4">
      <section className="syllabus-overview surface-card">
        <div className="syllabus-overview-copy">
          <p className="ticker" style={{ color: 'var(--accent)' }}>YOUR STUDY TRACKER</p>
          <h3 className="font-display text-2xl">Syllabus progress</h3>
          <p className="text-sm opacity-70">Track the topics you've genuinely covered. You can reopen any topic whenever you need revision.</p>
        </div>
        <div className="syllabus-overview-total">
          <strong>{totalTopics ? Math.round(totalDone / totalTopics * 100) : 0}%</strong>
          <span>{totalDone} / {totalTopics} topics complete</span>
        </div>
        <div className="syllabus-overview-track"><i style={{ width: `${totalTopics ? totalDone / totalTopics * 100 : 0}%` }} /></div>
      </section>

      <section className="syllabus-subject-grid" aria-label="Subjects">
        {summaries.map(({ subject, done, total, pct }) => (
          <button
            key={subject.id}
            type="button"
            className="syllabus-subject-card"
            data-active={selectedSubject === subject.id}
            onClick={() => setSelectedSubject(subject.id)}
            style={{ '--subject-color': subject.color } as CSSProperties}
          >
            <span className="syllabus-subject-top"><BookOpen size={17} /><span>{pct}%</span></span>
            <strong>{subject.name}</strong>
            <span className="syllabus-subject-count">{done} of {total} topics complete</span>
            <span className="syllabus-subject-track"><i style={{ width: `${pct}%` }} /></span>
          </button>
        ))}
      </section>

      <section className="surface-card syllabus-topic-panel">
        <div className="syllabus-topic-heading">
          <div>
            <p className="ticker" style={{ color: 'var(--accent)' }}>{activeSubject.short.toUpperCase()} · TOPIC CHECKLIST</p>
            <h3 className="font-display text-xl">{activeSubject.name}</h3>
            <p className="text-xs opacity-60">{activeSummary?.done ?? 0} completed · {activeSummary?.total ?? 0} total</p>
          </div>
          <label className="syllabus-show-completed">
            <input type="checkbox" checked={showCompleted} onChange={(event) => setShowCompleted(event.target.checked)} />
            Show completed
          </label>
        </div>

        <div className="syllabus-topic-list">
          {visibleTopics.map((topic) => {
            const done = topicDone(plan, topic.id);
            return (
              <article className="syllabus-topic-row" key={topic.id} data-done={done}>
                <button
                  type="button"
                  className="syllabus-topic-toggle"
                  aria-label={`${done ? 'Reopen' : 'Mark complete'} ${topic.title}`}
                  aria-pressed={done}
                  onClick={() => toggleTopic(topic.id, done)}
                >
                  {done ? <Check size={15} /> : <span />}
                </button>
                <div className="syllabus-topic-copy">
                  <strong>{topic.title}</strong>
                  <p>{topic.how}</p>
                  {topic.ref && <small>{topic.ref}</small>}
                </div>
                <span className="syllabus-topic-weight">LEVEL {topic.weight}</span>
              </article>
            );
          })}
          {visibleTopics.length === 0 && (
            <p className="syllabus-empty">All topics in this subject are marked complete.</p>
          )}
        </div>
      </section>
    </div>
  );
};

/* ==========================================================================
   TASK ROW
   ========================================================================== */
interface TaskRowProps {
  task: PlanTask;
  auto: { ok: boolean; text: string } | null;
  required: boolean;
  onComplete: (note: string) => void;
  onUndo: () => void;
}

const TaskRow: FC<TaskRowProps> = ({ task, auto, required, onComplete, onUndo }) => {
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState('');
  const Icon = KIND_ICON[task.kind];
  const needsNote = task.kind === 'study';
  const done = auto ? auto.ok : task.done;

  const submit = () => {
    if (needsNote && note.trim().length < 8) return;
    onComplete(note.trim());
    setAsking(false);
    setNote('');
  };

  return (
    <li className="plan-row" data-done={done} data-kind={task.kind}>
      <div className="plan-time font-display">{task.start || 'all day'}</div>
      <div className="plan-main">
        <p className="plan-task-title">
          <span className="plan-task-icon">
            <img src={`/assets/mission-control/${task.kind === 'study' || task.kind === 'review' ? 'study' : task.kind === 'workout' ? 'fitness' : task.kind === 'walk' ? 'walking' : task.kind === 'budget' ? 'wallet' : 'mission'}.png`} alt="" />
            <Icon className="plan-task-icon-fallback" />
          </span>
          {task.title}
          {required && <span className="must-chip">must-do</span>}
        </p>
        <p className="plan-detail">{task.detail}</p>
        <p className="ticker mt-1">
          {task.minutes > 0 ? `${task.minutes} min` : 'no fixed time'}
          {task.logAmount ? ` · logs ¥${task.logAmount}` : ''}
          {auto ? ` · ${auto.text}` : ''}
          {task.note ? ` · “${task.note}”` : ''}
        </p>
        {asking && (
          <div className="plan-note">
            <input
              className="monarch-input"
              autoFocus
              value={note}
              placeholder="One line on what you learned or practised"
              onChange={(e) => setNote(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submit();
              }}
            />
            <button type="button" className="btn-primary" disabled={note.trim().length < 8} onClick={submit}>
              Confirm
            </button>
            <button type="button" className="btn-ghost" onClick={() => setAsking(false)}>
              Cancel
            </button>
          </div>
        )}
      </div>
      <div className="plan-action">
        {auto ? (
          <span className="auto-chip" data-ok={auto.ok}>
            {auto.ok ? 'on track' : 'not yet'}
          </span>
        ) : task.done ? (
          <button type="button" className="btn-ghost" onClick={onUndo} title="Undo">
            <Undo2 className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            className="btn-primary plan-check"
            onClick={() => (needsNote ? setAsking(true) : onComplete(''))}
            aria-label={`Mark ${task.title} done`}
          >
            <Check className="w-4 h-4" />
          </button>
        )}
      </div>
    </li>
  );
};

/* ==========================================================================
   REWARD FUND
   ========================================================================== */
const FundTab: FC<{ archive: ArchiveData; today: string; onUpdateArchive: Updater; onNotify: PlanViewProps['onNotify'] }> = ({ archive, today, onUpdateArchive, onNotify }) => {
  const plan = getPlan(archive, today);
  const [contributions, setContributions] = useState<Record<string, string>>({});
  const [newName, setNewName] = useState('');
  const [newCost, setNewCost] = useState('100');
  const [newDate, setNewDate] = useState('2027-03-31');
  const goals = plan.settings.rewards;
  const totalTarget = goals.reduce((sum, goal) => sum + goal.cost, 0);
  const totalSaved = goals.reduce((sum, goal) => sum + Math.min(goal.cost, goal.savedAmount ?? 0), 0);
  const balance = computeWalletBalance(archive.wallet);

  const updateGoal = (id: string, patch: Partial<PlanSettings['rewards'][number]>) => {
    onUpdateArchive((a) => {
      const p = getPlan(a, today);
      return { ...a, plan: { ...p, settings: { ...p.settings, rewards: p.settings.rewards.map((goal) => goal.id === id ? { ...goal, ...patch } : goal) } } };
    });
  };
  const addGoal = () => {
    const name = newName.trim();
    const cost = Number(newCost);
    if (!name || !Number.isFinite(cost) || cost <= 0) {
      onNotify('Enter a name and a valid target amount.', 'error');
      return;
    }
    onUpdateArchive((a) => {
      const p = getPlan(a, today);
      return { ...a, plan: { ...p, settings: { ...p.settings, rewards: [...p.settings.rewards, { id: `goal_${Date.now().toString(36)}`, name, cost: Math.round(cost * 100) / 100, savedAmount: 0, targetDate: newDate }] } } };
    });
    setNewName('');
    setNewCost('100');
    onNotify(`Savings goal added: ${name}.`, 'success');
  };
  const addContribution = (id: string) => {
    const amount = Number(contributions[id]);
    if (!Number.isFinite(amount) || amount <= 0) {
      onNotify('Enter an amount greater than zero.', 'error');
      return;
    }
    const goal = goals.find((item) => item.id === id);
    if (!goal) return;
    if (amount > balance) {
      onNotify(`Your wallet only has ¥${balance.toFixed(2)} available.`, 'error');
      return;
    }
    onUpdateArchive((a) => {
      const p = getPlan(a, today);
      const currentGoal = p.settings.rewards.find((item) => item.id === id);
      if (!currentGoal) return a;
      const transaction = {
        id: `saving_${Date.now().toString(36)}`,
        type: 'expense' as const,
        amount: Math.round(amount * 100) / 100,
        category: 'Savings',
        description: `Set aside for ${currentGoal.name}`,
        date: today,
        createdAt: new Date().toISOString(),
      };
      return {
        ...a,
        wallet: { ...a.wallet, transactions: [...a.wallet.transactions, transaction] },
        plan: {
          ...p,
          settings: {
            ...p.settings,
            rewards: p.settings.rewards.map((item) => item.id === id
              ? { ...item, savedAmount: Math.round(((item.savedAmount ?? 0) + amount) * 100) / 100 }
              : item),
          },
        },
      };
    });
    setContributions((prev) => ({ ...prev, [id]: '' }));
    onNotify(`¥${amount.toFixed(2)} moved from your wallet into ${goal.name}.`, 'success');
  };
  const daysUntil = (date?: string) => {
    if (!date) return null;
    return Math.max(0, Math.ceil((new Date(`${date}T12:00:00`).getTime() - new Date(`${today}T12:00:00`).getTime()) / 86400000));
  };

  return (
    <div className="savings-dashboard space-y-4">
      <section className="savings-overview">
        <div className="savings-overview-top">
          <div><p className="ticker">YOUR PURCHASE PLAN</p><h3 className="savings-total">¥{totalSaved.toFixed(0)} <span>/ ¥{totalTarget.toFixed(0)}</span></h3><p className="savings-subtitle">Saved toward {goals.length} active goals</p></div>
          <div className="savings-wallet-chip"><Wallet className="w-5 h-5"/><div><small>WALLET BALANCE</small><strong>¥{balance.toFixed(0)}</strong></div></div>
        </div>
        <div className="savings-total-track"><i style={{ width: `${totalTarget ? Math.min(100, totalSaved / totalTarget * 100) : 0}%` }}/></div>
        <div className="savings-overview-foot"><span>{totalTarget ? Math.round(totalSaved / totalTarget * 100) : 0}% of goals funded</span><span>¥{Math.max(0, totalTarget-totalSaved).toFixed(0)} remaining</span></div>
      </section>
      <div className="savings-section-heading"><div><p className="ticker">PURCHASE GOALS</p><h3>Things you're saving for</h3></div><span className="savings-count">{goals.length} GOALS</span></div>
      {goals.map((goal, index) => {
        const saved = Math.max(0, goal.savedAmount ?? 0);
        const pct = goal.cost > 0 ? Math.min(100, saved / goal.cost * 100) : 0;
        const remaining = Math.max(0, goal.cost - saved);
        const days = daysUntil(goal.targetDate);
        const daily = days !== null && days > 0 ? remaining / days : remaining;
        const ready = remaining <= 0;
        const art = goal.name.toLowerCase().includes('jacket') ? 'jacket-reward' : goal.name.toLowerCase().includes('keyboard') ? 'keyboard-reward' : 'reward';
        return (
          <article key={goal.id} className="savings-goal-card">
            <div className="savings-goal-art"><img src={`/assets/mission-control/${art}.png`} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }}/><span>0{index+1}</span></div>
            <div className="savings-goal-content">
              <div className="savings-goal-head"><div><h4>{goal.name}</h4><p>{ready ? 'Fully funded — ready when you are' : goal.targetDate ? `Buy by ${goal.targetDate}` : 'No deadline set'}</p></div><strong>¥{goal.cost.toFixed(0)}</strong></div>
              <div className="savings-progress-track"><i style={{ width: `${pct}%` }}/></div>
              <div className="savings-goal-numbers"><b>¥{saved.toFixed(0)} saved</b><span>{ready ? 'GOAL REACHED' : `¥${remaining.toFixed(0)} LEFT`}</span></div>
              {!ready && <p className="savings-daily-target">{days === null ? 'Set a target date to calculate a daily amount.' : days === 0 ? `Deadline reached; ¥${remaining.toFixed(0)} still needed.` : `Save ¥${daily.toFixed(2)} per day to reach this by ${goal.targetDate}.`}</p>}
              <div className="savings-contribute">
                <input type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="Amount to set aside (¥)" value={contributions[goal.id] ?? ''} onChange={(e) => setContributions((prev) => ({ ...prev, [goal.id]: e.target.value }))} aria-label={`Amount to add to ${goal.name}`}/>
                <button type="button" onClick={() => addContribution(goal.id)} disabled={ready}>Add savings</button>
              </div>
              <div className="savings-goal-actions">
                {ready && !goal.claimedOn && <button type="button" onClick={() => { updateGoal(goal.id, { claimedOn: today }); onNotify(`${goal.name} marked as purchased.`, 'success'); }}>Mark as purchased</button>}
                <button type="button" className="savings-remove" onClick={() => { if (window.confirm(`Remove "${goal.name}" from your goals?`)) onUpdateArchive((a) => { const p=getPlan(a,today); return { ...a, plan: { ...p, settings: { ...p.settings, rewards: p.settings.rewards.filter((item)=>item.id!==goal.id) } } }; }); }}>Remove goal</button>
              </div>
            </div>
          </article>
        );
      })}
      <section className="savings-add-card">
        <div className="savings-add-heading"><span><Gift className="w-5 h-5"/></span><div><h3>Add something you want</h3><p>Set a price and deadline. The daily target is calculated for you.</p></div></div>
        <div className="savings-add-fields">
          <label><span>WHAT ARE YOU SAVING FOR?</span><input value={newName} onChange={(e)=>setNewName(e.target.value)} placeholder="Headphones, trip, new phone…"/></label>
          <label><span>TARGET PRICE (¥)</span><input type="number" min="1" value={newCost} onChange={(e)=>setNewCost(e.target.value)}/></label>
          <label><span>BUY BY</span><input type="date" value={newDate} onChange={(e)=>setNewDate(e.target.value)}/></label>
        </div>
        <button type="button" className="savings-create-button" onClick={addGoal}>+ Create savings goal</button>
      </section>
      <p className="savings-footnote">Adding savings moves the amount out of your everyday Wallet balance and into this goal. The app blocks transfers larger than your available balance. Marking a goal as purchased does not create a second expense automatically.</p>
    </div>
  );
};

/* ==========================================================================
   SETTINGS
   ========================================================================== */
interface SettingsTabProps {
  settings: PlanSettings;
  onChange: (patch: Partial<PlanSettings>) => void;
  onResetProgress: () => void;
  onNotify: PlanViewProps['onNotify'];
}

const SettingsTab: FC<SettingsTabProps> = ({ settings, onChange, onResetProgress, onNotify }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GeoPlace[]>([]);
  const [busy, setBusy] = useState(false);

  const search = async () => {
    setBusy(true);
    try {
      const r = await searchPlace(query);
      setResults(r);
      if (r.length === 0) onNotify('No places found. Try a bigger nearby city.', 'info');
    } catch {
      onNotify('Place search failed. Check your connection.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const useMine = async () => {
    setBusy(true);
    try {
      const p = await currentPosition();
      onChange({ location: p });
      onNotify('Location saved.', 'success');
    } catch (e) {
      onNotify(e instanceof Error ? e.message : 'Could not get your location.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="surface-card space-y-3">
        <p className="ticker" style={{ color: 'var(--accent)' }}>
          location for weather
        </p>
        <p className="text-sm">{settings.location ? `Using ${settings.location.name}` : 'No location set yet.'}</p>
        <div className="flex gap-2 flex-wrap">
          <button type="button" className="btn-primary" disabled={busy} onClick={() => void useMine()}>
            <MapPin className="w-4 h-4 inline mr-1.5" />
            Use my location
          </button>
          {settings.location && (
            <button type="button" className="btn-ghost" onClick={() => onChange({ location: undefined })}>
              Remove
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <input
            className="monarch-input"
            placeholder="Or search a city"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void search();
            }}
          />
          <button type="button" className="btn-ghost" disabled={busy || query.trim().length < 2} onClick={() => void search()}>
            Search
          </button>
        </div>
        {results.length > 0 && (
          <ul className="geo-list">
            {results.map((r) => (
              <li key={`${r.lat},${r.lon}`}>
                <button
                  type="button"
                  onClick={() => {
                    onChange({ location: r });
                    setResults([]);
                    setQuery('');
                  }}
                >
                  {r.name}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="surface-card space-y-3">
        <p className="ticker" style={{ color: 'var(--accent)' }}>
          your day
        </p>
        <div className="settings-grid">
          <label>
            <span className="ticker">wake</span>
            <input type="time" className="monarch-input" value={settings.wake} onChange={(e) => e.target.value && onChange({ wake: e.target.value })} />
          </label>
          <label>
            <span className="ticker">sleep</span>
            <input type="time" className="monarch-input" value={settings.sleep} onChange={(e) => e.target.value && onChange({ sleep: e.target.value })} />
          </label>
          <label>
            <span className="ticker">study hours a day: {settings.studyHours}</span>
            <input
              type="range"
              min={2}
              max={8}
              step={0.5}
              value={settings.studyHours}
              onChange={(e) => onChange({ studyHours: Number(e.target.value) })}
            />
          </label>
          <label>
            <span className="ticker">daily food cap (¥)</span>
            <input
              type="number"
              min={5}
              max={100}
              className="monarch-input"
              value={settings.foodCap}
              onChange={(e) => onChange({ foodCap: Math.max(5, Number(e.target.value) || 17) })}
            />
          </label>
        </div>
        <p className="ticker">changes apply to tomorrow’s plan, or press Refresh on Today to rebuild now</p>
      </div>

      <div className="surface-card space-y-3">
        <p className="ticker" style={{ color: 'var(--accent)' }}>
          penalty rules
        </p>
        <div className="settings-grid">
          <label>
            <span className="ticker">what counts as a must-do</span>
            <select
              className="monarch-input"
              value={settings.penaltyScope}
              onChange={(e) => onChange({ penaltyScope: e.target.value as PlanSettings['penaltyScope'] })}
            >
              <option value="study">Study blocks only</option>
              <option value="all">Every task I tick by hand</option>
            </select>
          </label>
          <label>
            <span className="ticker">photos per miss</span>
            <input
              type="number"
              min={1}
              max={3}
              className="monarch-input"
              value={settings.penaltyPerMiss}
              onChange={(e) => onChange({ penaltyPerMiss: Math.min(3, Math.max(1, Number(e.target.value) || 1)) })}
            />
          </label>
          <label>
            <span className="ticker">max photos per day</span>
            <input
              type="number"
              min={1}
              max={5}
              className="monarch-input"
              value={settings.penaltyDailyCap}
              onChange={(e) => onChange({ penaltyDailyCap: Math.min(5, Math.max(1, Number(e.target.value) || 1)) })}
            />
          </label>
        </div>
      </div>

      <div className="surface-card space-y-3">
        <p className="ticker" style={{ color: 'var(--accent)' }}>
          rewards you are saving for
        </p>
        {settings.rewards.map((r) => (
          <div key={r.id} className="reward-edit">
            <input
              className="monarch-input"
              value={r.name}
              onChange={(e) => onChange({ rewards: settings.rewards.map((x) => (x.id === r.id ? { ...x, name: e.target.value } : x)) })}
            />
            <input
              type="number"
              min={1}
              className="monarch-input reward-cost"
              value={r.cost}
              onChange={(e) =>
                onChange({ rewards: settings.rewards.map((x) => (x.id === r.id ? { ...x, cost: Math.max(1, Number(e.target.value) || 1) } : x)) })
              }
            />
            <button type="button" className="btn-ghost" onClick={() => onChange({ rewards: settings.rewards.filter((x) => x.id !== r.id) })}>
              ✕
            </button>
          </div>
        ))}
        <button
          type="button"
          className="btn-ghost"
          onClick={() =>
            onChange({
              rewards: [...settings.rewards, { id: `r_${Date.now().toString(36)}`, name: 'New reward', cost: 50 }],
            })
          }
        >
          Add a reward
        </button>
      </div>

      <div className="surface-card">
        <p className="ticker mb-2" style={{ color: 'var(--accent)' }}>
          syllabus
        </p>
        <button type="button" className="btn-ghost" onClick={onResetProgress}>
          Reset progress to the starting point
        </button>
      </div>
    </div>
  );
};
