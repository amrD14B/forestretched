import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Activity, ArrowUp, BookOpen, Check, Cpu, Dumbbell, ShieldCheck, Snowflake, Target, Trash2, X } from 'lucide-react';
import { calculateSystemState } from '../utils/leveling';
import type { ArchiveData, QuestCategory, QuestDifficulty, QuestItem, QuestScope } from '../types';

type Message = { role: 'user' | 'assistant'; text: string };
type JarvisAction =
  | { type: 'create_quest'; title: string; description?: string; category: QuestCategory; difficulty: QuestDifficulty; xpReward: number; scope: QuestScope; date: string }
  | { type: 'add_journal'; title: string; happened?: string; studied?: string; reflections?: string; date: string }
  | { type: 'move_plan_task'; taskTitle: string; sourceDate: string; targetDate: string };
type PendingAction = { action: JarvisAction; description: string };

interface JarvisAssistantProps {
  archive: ArchiveData;
  accessToken: string;
  onUpdateArchive: (update: (archive: ArchiveData) => ArchiveData) => void;
  userId: string;
}

const localDate = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const id = (prefix: string) => `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

function makeArchiveContext(archive: ArchiveData): string {
  const today = localDate();
  const days = archive.plan?.days ?? {};
  const plan = Object.entries(days).sort(([a], [b]) => b.localeCompare(a)).slice(0, 14).map(([date, day]) => ({
    date, tasks: day.tasks.map((task) => ({ title: task.title, kind: task.kind, done: task.done, required: task.required, start: task.start, minutes: task.minutes })),
  }));
  return JSON.stringify({
    profile: { name: archive.profile?.name, headline: archive.profile?.headline, ambitions: archive.profile?.ambitions },
    today,
    quests: [...(archive.dailyQuests ?? []), ...(archive.persistentQuests ?? [])].slice(-100).map((q) => ({ id: q.id, title: q.title, category: q.category, status: q.status, scope: q.scope, date: q.date, completedAt: q.completedAt, xpReward: q.xpReward })),
    questHistory: (archive.questHistory ?? []).slice(-100).map((q) => ({ title: q.title, category: q.category, status: q.status, date: q.date, xpReward: q.xpReward })),
    subjects: (archive.subjects ?? []).map((s) => ({ name: s.name, chaptersTotal: s.chapters.length, completed: s.chapters.filter((c) => c.status === 'completed').length, inProgress: s.chapters.filter((c) => c.status === 'in_progress').map((c) => c.title) })),
    studySessions: (archive.studySessions ?? []).slice(-90).map((s) => ({ date: s.date, subject: s.subjectName, chapter: s.chapterTitle, learned: s.learned?.slice(0, 350) })),
    journal: (archive.dailyEntries ?? []).slice(-60).map((e) => ({ date: e.date, title: e.title, happened: e.happened?.slice(0, 350), studied: e.studied?.slice(0, 300), reflections: e.reflections?.slice(0, 300), tags: e.tags })),
    plan,
    weeklyReflections: (archive.weeks ?? []).slice(-16),
    memories: (archive.memories ?? []).slice(-40).map((m) => ({ date: m.date, title: m.title, location: m.location, description: m.description?.slice(0, 250), tags: m.tags })),
    activityLogs: (archive.activityLogs ?? []).slice(-60).map((a) => ({ date: a.date, walkingKm: a.walkingKm, bikeUsed: a.bikeUsed, workoutCompleted: a.workoutCompleted })),
  }, null, 2);
}

function validAction(value: unknown): value is JarvisAction {
  if (!value || typeof value !== 'object') return false;
  const a = value as Record<string, unknown>;
  const date = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);
  if (a.type === 'create_quest') return typeof a.title === 'string' && a.title.trim().length > 0 && a.title.length <= 120 && date(a.date) && ['academic', 'physical', 'personal', 'financial'].includes(String(a.category)) && ['Easy', 'Normal', 'Hard', 'Trial'].includes(String(a.difficulty)) && ['daily', 'weekly', 'long_term'].includes(String(a.scope)) && typeof a.xpReward === 'number';
  if (a.type === 'add_journal') return typeof a.title === 'string' && a.title.trim().length > 0 && a.title.length <= 120 && date(a.date);
  if (a.type === 'move_plan_task') return typeof a.taskTitle === 'string' && a.taskTitle.trim().length > 0 && a.taskTitle.length <= 160 && date(a.sourceDate) && date(a.targetDate) && a.sourceDate !== a.targetDate;
  return false;
}

function describeAction(action: JarvisAction, archive: ArchiveData): string {
  if (action.type === 'create_quest') return `Create ${action.scope.replace('_', ' ')} quest “${action.title}” for ${action.date} (${action.xpReward} XP).`;
  if (action.type === 'add_journal') return `Add journal entry “${action.title}” dated ${action.date}.`;
  const matches = archive.plan?.days[action.sourceDate]?.tasks.filter((task) => task.title.toLowerCase() === action.taskTitle.toLowerCase()) ?? [];
  if (matches.length !== 1) return matches.length ? `Move “${action.taskTitle}” from ${action.sourceDate} to ${action.targetDate} (${matches.length} matching tasks found; cannot safely apply).` : `Move “${action.taskTitle}” from ${action.sourceDate} to ${action.targetDate} (task not found).`;
  return `Move “${matches[0].title}” from ${action.sourceDate} to ${action.targetDate}.`;
}

export function JarvisAssistant({ archive, accessToken, onUpdateArchive, userId }: JarvisAssistantProps) {
  const historyKey = `forestretched_jarvis_history_${userId}`;
  const [messages, setMessages] = useState<Message[]>(() => {
    try {
      const saved = localStorage.getItem(historyKey);
      if (saved) { const parsed = JSON.parse(saved) as Message[]; if (Array.isArray(parsed)) return parsed.filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string').slice(-40); }
    } catch { /* Ignore an invalid local chat history; archive data is unaffected. */ }
    return [{ role: 'assistant', text: `ELSA online, ${archive.profile?.name || 'commander'}. I can search your journal, analyze study history, prepare weekly reports, and manage approved archive changes.` }];
  });
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState<PendingAction | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const archiveContext = useMemo(() => makeArchiveContext(archive), [archive]);

  useEffect(() => {
    try { localStorage.setItem(historyKey, JSON.stringify(messages.slice(-40))); } catch { /* Chat history is optional and never blocks archive use. */ }
  }, [historyKey, messages]);

  const sendMessage = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || busy) return;
    const userMessage: Message = { role: 'user', text: trimmed };
    const nextMessages: Message[] = [...messages, userMessage].slice(-12);
    setMessages(nextMessages);
    setInput(''); setBusy(true); setError(''); setPending(null);
    try {
      const response = await fetch('/api/jarvis', {
        method: 'POST',
        headers: { 'content-type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ messages: nextMessages, archiveContext, localDate: localDate() }),
      });
      const raw = await response.text();
      let data: { reply?: string; action?: unknown; error?: string } = {};
      try {
        data = raw ? JSON.parse(raw) : {};
      } catch {
        throw new Error('ELSA server is not running. Start it with "npx wrangler dev" in a second terminal, then try again.');
      }
      if (!response.ok || !data.reply) throw new Error(data.error || 'ELSA could not respond.');
      const assistantMessage: Message = { role: 'assistant', text: data.reply };
      setMessages((current) => [...current, assistantMessage].slice(-14));
      if (validAction(data.action)) setPending({ action: data.action, description: describeAction(data.action, archive) });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong.');
    } finally {
      setBusy(false);
      window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }), 50);
    }
  };

  const confirmAction = () => {
    if (!pending) return;
    const action = pending.action;
    if (action.type === 'create_quest') {
      const xpReward = Math.max(5, Math.min(500, Math.round(action.xpReward)));
      const quest: QuestItem = {
        id: id('jarvis_q'), title: action.title.trim(), description: action.description || 'Created with ELSA.',
        category: action.category, difficulty: action.difficulty, xpReward, scope: action.scope,
        date: action.date, status: 'active', isCustom: true,
      };
      onUpdateArchive((prev) => action.scope === 'daily'
        ? { ...prev, dailyQuests: [...prev.dailyQuests, quest] }
        : { ...prev, persistentQuests: [...prev.persistentQuests, quest] });
    } else if (action.type === 'add_journal') {
      const entry = {
        id: id('jarvis_entry'), date: action.date, title: action.title.trim(), happened: action.happened || '',
        activities: [], reflections: action.reflections || '', studied: action.studied || '', tags: ['JARVIS'], updatedAt: new Date().toISOString(),
      };
      onUpdateArchive((prev) => ({ ...prev, dailyEntries: [...prev.dailyEntries.filter((e) => e.date !== action.date || e.title !== entry.title), entry] }));
    } else {
      const source = archive.plan?.days[action.sourceDate];
      const matches = source?.tasks.filter((task) => task.title.toLowerCase() === action.taskTitle.toLowerCase()) ?? [];
      const targetAlreadyHasTask = archive.plan?.days[action.targetDate]?.tasks.some((task) => task.title.toLowerCase() === action.taskTitle.toLowerCase()) ?? false;
      if (!source || matches.length !== 1 || targetAlreadyHasTask || !archive.plan) {
        setError('I could not safely move that task. It may have changed or the title may not be unique.');
        setPending(null);
        return;
      }
      const task = matches[0];
      onUpdateArchive((prev) => {
        if (!prev.plan) return prev;
        const latestSource = prev.plan.days[action.sourceDate];
        if (!latestSource || !latestSource.tasks.some((item) => item.id === task.id)) return prev;
        const target = prev.plan.days[action.targetDate] ?? { date: action.targetDate, generatedAt: new Date().toISOString(), tasks: [] };
        return { ...prev, plan: { ...prev.plan, days: {
          ...prev.plan.days,
          [action.sourceDate]: { ...latestSource, tasks: latestSource.tasks.filter((item) => item.id !== task.id) },
          [action.targetDate]: { ...target, tasks: [...target.tasks, { ...task, done: false, doneAt: undefined }] },
        } } };
      });
    }
    const confirmationMessage: Message = { role: 'assistant', text: 'Confirmed. The change has been applied to your Forestretched archive and will sync through the existing save system.' };
    setMessages((current) => [...current, confirmationMessage].slice(-14));
    setPending(null);
  };

  const handleSubmit = (event: FormEvent) => { event.preventDefault(); void sendMessage(input); };

  const liveStats = useMemo(() => {
    const state = calculateSystemState(archive);
    const chapters = archive.subjects.flatMap((subject) => subject.chapters);
    const doneChapters = chapters.filter((chapter) => chapter.status === 'completed').length;
    const dailyDone = archive.dailyQuests.filter((quest) => quest.status === 'completed').length;
    const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
    return {
      tiles: [
        { label: 'Study', value: `${pct(doneChapters, chapters.length)}%`, icon: BookOpen },
        { label: 'Physical', value: `${pct(state.workoutDaysThisWeek, 7)}%`, icon: Dumbbell },
        { label: 'Consistency', value: `${state.activeStreakDays}d`, icon: Activity },
        { label: 'Quests', value: `${dailyDone}/${archive.dailyQuests.length}`, icon: Target },
      ],
      intel: archive.dailyQuests.slice(0, 4).map((quest) => ({ title: quest.title, done: quest.status === 'completed' })),
      intelDone: archive.dailyQuests.slice(0, 4).filter((quest) => quest.status === 'completed').length,
    };
  }, [archive]);

  const shell = { background: 'radial-gradient(ellipse at 50% -10%, rgba(60,150,230,.22), transparent 55%), linear-gradient(180deg, #06101c 0%, #030811 100%)', borderColor: 'rgba(90,170,255,.22)' } as const;
  const panel = { background: 'linear-gradient(180deg, rgba(14,30,52,.72), rgba(6,14,26,.78))', borderColor: 'rgba(110,180,255,.28)', boxShadow: '0 0 0 1px rgba(110,180,255,.05) inset, 0 18px 50px rgba(0,0,0,.35)', backdropFilter: 'blur(10px)' } as const;
  const quickPrompts = ['What did I study this week?', 'Write a report of my last 7 days.', 'Search my journal for Java.', 'What subjects have I neglected?'];

  return (
    <div className="relative rounded-3xl border overflow-hidden p-4 sm:p-6" style={shell}>
      <div className="pointer-events-none absolute inset-0 opacity-[0.18]" style={{ backgroundImage: 'radial-gradient(rgba(170,215,255,.7) 1px, transparent 1px)', backgroundSize: '26px 26px', maskImage: 'linear-gradient(to bottom, black, transparent 70%)' }} />

      <header className="relative flex items-center gap-4 mb-5">
        <div className="grid place-items-center w-12 h-12 rounded-full border" style={{ borderColor: 'rgba(120,190,255,.45)', color: '#bfe6ff', background: 'radial-gradient(circle, rgba(70,160,255,.35), rgba(10,30,60,.4))', boxShadow: '0 0 24px rgba(70,160,255,.35)' }}>
          <Snowflake size={22} strokeWidth={1.5} />
        </div>
        <div>
          <h2 className="font-display text-3xl tracking-[.18em] leading-none" style={{ color: '#e6f4ff' }}>ELSA</h2>
          <p className="text-[10px] tracking-[.28em] mt-1.5" style={{ color: '#7fb9e6' }}>EXECUTIVE LIFE SYSTEM ASSISTANT</p>
        </div>
        <div className="ml-auto text-[10px] font-mono-code tracking-widest" style={{ color: '#8fd3ff' }}>ONLINE · v1.4</div>
      </header>

      <div className="relative grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section className="rounded-2xl border flex flex-col min-h-[560px] overflow-hidden" style={panel}>
          <div className="flex items-center justify-between px-5 py-3 border-b" style={{ borderColor: 'rgba(110,180,255,.18)' }}>
            <div className="flex items-center gap-2 text-xs tracking-widest" style={{ color: '#e6f4ff' }}>
              <span className="w-2 h-2 rounded-full bg-emerald-400" /> ELSA <span style={{ color: '#4f7aa0' }}>//</span> <span style={{ color: '#77d6aa' }}>ONLINE</span>
            </div>
            <button type="button" onClick={() => { const fresh: Message[] = [{ role: 'assistant', text: 'Conversation cleared. Your Forestretched archive has not been changed.' }]; setMessages(fresh); setPending(null); setError(''); }} title="Clear chat" className="p-1.5 rounded-md hover:bg-white/5" style={{ color: '#7fb9e6' }}>
              <Trash2 size={14} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4 max-h-[460px]">
            {messages.map((message, index) => (
              <div key={`${index}-${message.role}`} className={`flex items-end gap-2 ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {message.role === 'assistant' && <div className="shrink-0 grid place-items-center w-8 h-8 rounded-full border" style={{ borderColor: 'rgba(120,190,255,.35)', color: '#bfe6ff' }}><Snowflake size={14} /></div>}
                <div className="max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap" style={message.role === 'user' ? { background: 'rgba(60,130,210,.28)', border: '1px solid rgba(120,190,255,.3)', color: '#eaf4ff' } : { background: 'rgba(255,255,255,.04)', border: '1px solid rgba(255,255,255,.08)', color: '#dbe9f7' }}>
                  {message.text}
                </div>
                {message.role === 'user' && <div className="shrink-0 grid place-items-center w-8 h-8 rounded-full border" style={{ borderColor: 'rgba(120,190,255,.35)', color: '#bfe6ff' }}><Cpu size={14} /></div>}
              </div>
            ))}
            {busy && <div className="flex items-center gap-2 text-xs" style={{ color: '#9fd4ff' }}><span className="flex gap-1"><i className="w-1.5 h-1.5 rounded-full bg-sky-300 animate-bounce" /><i className="w-1.5 h-1.5 rounded-full bg-sky-300 animate-bounce [animation-delay:120ms]" /><i className="w-1.5 h-1.5 rounded-full bg-sky-300 animate-bounce [animation-delay:240ms]" /></span> ELSA is processing...</div>}
          </div>

          {pending && (
            <div className="mx-4 mb-3 rounded-xl border p-3" style={{ background: 'rgba(30,95,150,.18)', borderColor: 'rgba(100,180,255,.45)' }}>
              <div className="text-[10px] tracking-widest mb-2" style={{ color: '#bfe6ff' }}>ACTION PROPOSAL · REVIEW BEFORE SAVING</div>
              <p className="text-sm" style={{ color: '#eaf4ff' }}>{pending.description}</p>
              <div className="flex gap-2 mt-3">
                <button type="button" onClick={confirmAction} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold" style={{ background: '#83caff', color: '#071522' }}><Check size={14} /> Confirm & save</button>
                <button type="button" onClick={() => setPending(null)} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs border border-white/20" style={{ color: '#dbe9f7' }}><X size={14} /> Cancel</button>
              </div>
            </div>
          )}
          {error && <div className="mx-4 mb-2 rounded-lg px-3 py-2 text-xs text-rose-200 bg-rose-950/50">{error}</div>}

          <form onSubmit={handleSubmit} className="p-4 border-t" style={{ borderColor: 'rgba(110,180,255,.18)' }}>
            <div className="flex items-center gap-2 rounded-2xl border px-3 py-1.5" style={{ borderColor: 'rgba(120,190,255,.35)', background: 'rgba(255,255,255,.03)' }}>
              <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Ask ELSA anything..." className="min-w-0 flex-1 bg-transparent outline-none text-sm px-2 py-2 placeholder:text-slate-500" style={{ color: '#f3f8ff' }} disabled={busy} />
              <button type="submit" disabled={busy || !input.trim()} title="Send" className="p-2 rounded-xl disabled:opacity-30" style={{ color: '#071522', background: '#83caff' }}><ArrowUp size={17} /></button>
            </div>
            <div className="flex items-center justify-between mt-2 px-1 text-[10px]" style={{ color: '#5f86a8' }}>
              <span className="inline-flex items-center gap-1"><ShieldCheck size={11} /> Private session · confirmation required</span>
              <span className="inline-flex items-center gap-1"><Cpu size={11} /> Gemini AI</span>
            </div>
          </form>
        </section>

        <aside className="flex flex-col gap-4">
          <div className="rounded-2xl border p-4" style={panel}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs tracking-widest" style={{ color: '#e6f4ff' }}>SYSTEM OVERVIEW</p>
              <span className="text-[10px] tracking-widest" style={{ color: '#77d6aa' }}>● ONLINE</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {liveStats.tiles.map(({ label, value, icon: Icon }) => (
                <div key={label} className="rounded-xl border p-3 text-center" style={{ borderColor: 'rgba(110,180,255,.2)', background: 'rgba(255,255,255,.02)' }}>
                  <Icon size={16} className="mx-auto" style={{ color: '#8fd3ff' }} />
                  <p className="font-display text-xl mt-1.5" style={{ color: '#eaf4ff' }}>{value}</p>
                  <p className="text-[10px] tracking-widest mt-0.5" style={{ color: '#7fb9e6' }}>{label.toUpperCase()}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border p-4" style={panel}>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs tracking-widest" style={{ color: '#e6f4ff' }}>TODAY'S INTEL</p>
              <span className="text-[10px]" style={{ color: '#7fb9e6' }}>{liveStats.intelDone} / {liveStats.intel.length}</span>
            </div>
            {liveStats.intel.length === 0 && <p className="text-xs" style={{ color: '#7fb9e6' }}>No quests for today yet.</p>}
            <ul className="space-y-2.5">
              {liveStats.intel.map((item) => (
                <li key={item.title} className="flex items-start gap-2.5 text-xs" style={{ color: item.done ? '#9fd4ff' : '#cfe4f7' }}>
                  <span className="mt-0.5 grid place-items-center w-3.5 h-3.5 rounded-sm border shrink-0" style={{ borderColor: 'rgba(120,190,255,.5)', background: item.done ? 'rgba(120,190,255,.45)' : 'transparent' }}>
                    {item.done && <Check size={10} />}
                  </span>
                  <span className={item.done ? 'line-through opacity-70' : ''}>{item.title}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border p-4" style={panel}>
            <p className="text-xs tracking-widest mb-3" style={{ color: '#e6f4ff' }}>TRY A COMMAND</p>
            <div className="flex flex-col gap-2">
              {quickPrompts.map((prompt) => (
                <button key={prompt} type="button" onClick={() => void sendMessage(prompt)} disabled={busy} className="text-left rounded-xl border px-3 py-2 text-xs disabled:opacity-40 hover:bg-white/5" style={{ borderColor: 'rgba(110,180,255,.22)', color: '#cfe4f7' }}>{prompt}</button>
              ))}
            </div>
            <p className="text-[10px] mt-3" style={{ color: '#5f86a8' }}>Conversation history is stored locally in this browser, separately for each signed-in account.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
