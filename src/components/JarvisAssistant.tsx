import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Activity, ArrowUp, Bot, Check, Cpu, Radio, ShieldCheck, Sparkles, X } from 'lucide-react';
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
    return [{ role: 'assistant', text: `JARVIS online, ${archive.profile?.name || 'commander'}. I can search your journal, analyze study history, prepare weekly reports, and manage approved archive changes.` }];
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
      const data = await response.json() as { reply?: string; action?: unknown; error?: string };
      if (!response.ok || !data.reply) throw new Error(data.error || 'JARVIS could not respond.');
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
        id: id('jarvis_q'), title: action.title.trim(), description: action.description || 'Created with JARVIS.',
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

  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl border p-5 sm:p-8" style={{ background: 'radial-gradient(circle at 50% 0%, rgba(44,150,255,.17), transparent 42%), var(--bg-surface)', borderColor: 'rgba(77,170,255,.32)' }}>
        <div className="absolute inset-0 pointer-events-none opacity-30" style={{ backgroundImage: 'linear-gradient(rgba(80,160,255,.08) 1px, transparent 1px), linear-gradient(90deg, rgba(80,160,255,.08) 1px, transparent 1px)', backgroundSize: '34px 34px', maskImage: 'linear-gradient(to bottom, black, transparent)' }} />
        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,440px)] items-center">
          <div className="flex flex-col items-center text-center py-5">
            <div className="relative grid place-items-center w-36 h-36 sm:w-44 sm:h-44 rounded-full border" style={{ borderColor: 'rgba(77,170,255,.55)', boxShadow: '0 0 45px rgba(40,145,255,.2), inset 0 0 35px rgba(40,145,255,.12)' }}>
              <div className="absolute inset-3 rounded-full border border-dashed animate-spin" style={{ borderColor: 'rgba(90,180,255,.35)', animationDuration: '24s' }} />
              <div className="absolute inset-6 rounded-full border" style={{ borderColor: 'rgba(90,180,255,.25)' }} />
              <div className="grid place-items-center w-20 h-20 rounded-full" style={{ color: '#9bd9ff', background: 'radial-gradient(circle, rgba(50,165,255,.32), rgba(15,50,90,.25))', boxShadow: '0 0 35px rgba(45,160,255,.45)' }}><Bot size={42} strokeWidth={1.3} /></div>
            </div>
            <p className="mt-5 text-[11px] tracking-[.35em] font-mono-code" style={{ color: '#75bdff' }}>FORESTRETCHED INTELLIGENCE</p>
            <h2 className="font-display text-5xl sm:text-6xl font-bold tracking-[.12em] mt-1">JARVIS</h2>
            <p className="text-sm mt-2" style={{ color: 'var(--text-secondary)' }}>Your personal operating intelligence</p>
            <div className="flex items-center gap-2 mt-4 text-[10px] font-mono-code" style={{ color: '#77d6aa' }}><span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> ONLINE · TEXT COMMANDS ONLY</div>
          </div>

          <div className="rounded-2xl border overflow-hidden min-h-[480px] flex flex-col" style={{ background: 'rgba(5,12,22,.88)', borderColor: 'rgba(90,170,255,.3)', color: '#eaf4ff', boxShadow: '0 20px 60px rgba(0,0,0,.25)' }}>
            <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: 'rgba(90,170,255,.2)', background: 'rgba(50,120,190,.1)' }}>
              <div className="flex items-center gap-2"><Radio size={15} style={{ color: '#76c5ff' }} /><span className="text-xs font-semibold tracking-widest">JARVIS COMMAND</span></div>
              <div className="flex items-center gap-3"><button type="button" onClick={() => { const fresh: Message[] = [{ role: 'assistant', text: 'Conversation cleared. Your Forestretched archive has not been changed.' }]; setMessages(fresh); setPending(null); setError(''); }} className="text-[10px] text-slate-400 hover:text-white">CLEAR CHAT</button><span className="text-[10px] text-emerald-300">CONNECTED</span><Activity size={14} className="text-emerald-300" /></div>
            </div>
            <div className="flex-1 max-h-[440px] overflow-y-auto p-4 space-y-4">
              {messages.map((message, index) => <div key={`${index}-${message.role}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div className="max-w-[92%] rounded-2xl px-3.5 py-3 text-sm leading-relaxed whitespace-pre-wrap" style={message.role === 'user' ? { background: 'rgba(45,125,205,.32)', border: '1px solid rgba(90,170,255,.25)' } : { background: 'rgba(255,255,255,.06)', border: '1px solid rgba(255,255,255,.08)' }}>
                  {message.role === 'assistant' && <div className="flex items-center gap-1.5 text-[10px] tracking-widest mb-2" style={{ color: '#82c9ff' }}><Sparkles size={12} /> JARVIS</div>}{message.text}
                </div>
              </div>)}
              {busy && <div className="flex items-center gap-2 text-xs text-blue-200"><span className="flex gap-1"><i className="w-1.5 h-1.5 rounded-full bg-blue-300 animate-bounce"/><i className="w-1.5 h-1.5 rounded-full bg-blue-300 animate-bounce [animation-delay:120ms]"/><i className="w-1.5 h-1.5 rounded-full bg-blue-300 animate-bounce [animation-delay:240ms]"/></span> JARVIS is processing...</div>}
              <div ref={bottomRef} />
            </div>
            {pending && <div className="mx-3 mb-3 rounded-xl border p-3" style={{ background: 'rgba(30,95,150,.18)', borderColor: 'rgba(100,180,255,.45)' }}>
              <div className="text-[10px] tracking-widest text-sky-200 mb-2">ACTION PROPOSAL · REVIEW BEFORE SAVING</div>
              <p className="text-sm">{pending.description}</p>
              <div className="flex gap-2 mt-3"><button type="button" onClick={confirmAction} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold" style={{ background: '#83caff', color: '#071522' }}><Check size={14}/> Confirm & save</button><button type="button" onClick={() => setPending(null)} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs border border-white/20"><X size={14}/> Cancel</button></div>
            </div>}
            {error && <div className="mx-3 mb-2 rounded-lg px-3 py-2 text-xs text-rose-200 bg-rose-950/50">{error}</div>}
            <form onSubmit={handleSubmit} className="p-3 border-t" style={{ borderColor: 'rgba(90,170,255,.2)' }}>
              <div className="flex items-center gap-2 rounded-xl border px-2 py-1.5" style={{ borderColor: 'rgba(110,180,255,.4)', background: 'rgba(255,255,255,.04)' }}>
                <input value={input} onChange={(event) => setInput(event.target.value)} placeholder="Type a command for JARVIS..." className="min-w-0 flex-1 bg-transparent outline-none text-sm px-2 py-2 placeholder:text-slate-400" style={{ color: '#f3f8ff' }} disabled={busy} />
                <button type="submit" disabled={busy || !input.trim()} title="Send command" className="p-2 rounded-lg disabled:opacity-30" style={{ color: '#071522', background: '#83caff' }}><ArrowUp size={17}/></button>
              </div>
              <div className="flex items-center justify-between mt-2 px-1 text-[9px] text-slate-400"><span className="inline-flex items-center gap-1"><ShieldCheck size={11}/> Private session · confirmation required</span><span className="inline-flex items-center gap-1"><Cpu size={11}/> Gemini AI</span></div>
            </form>
          </div>
        </div>
      </section>
      <div className="rounded-xl border p-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        <p className="text-[10px] tracking-widest mb-3" style={{ color: 'var(--text-muted)' }}>TRY A COMMAND</p>
        <div className="flex flex-wrap gap-2">
          {["What did I study this week?", "Write a report of my last 7 days.", "Search my journal for Java.", "What subjects have I neglected?"].map((prompt) => <button key={prompt} type="button" onClick={() => void sendMessage(prompt)} disabled={busy} className="rounded-full border px-3 py-2 text-xs disabled:opacity-40" style={{ borderColor: 'rgba(90,170,255,.3)', color: 'var(--text-secondary)' }}>{prompt}</button>)}
        </div>
        <p className="text-[10px] mt-3" style={{ color: 'var(--text-muted)' }}>Conversation history is stored locally in this browser, separately for each signed-in account.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl border p-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}><div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}><Cpu size={14}/> ARCHIVE ACCESS</div><p className="font-display text-2xl mt-2">CONNECTED</p><p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>Quests, journal, study logs and plans</p></div>
        <div className="rounded-xl border p-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}><div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}><ShieldCheck size={14}/> ACTION SAFETY</div><p className="font-display text-2xl mt-2">CONFIRM FIRST</p><p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>JARVIS proposes; you approve before data changes</p></div>
        <div className="rounded-xl border p-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}><div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}><Check size={14}/> COMMANDS</div><p className="font-display text-2xl mt-2">WRITE ENABLED</p><p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>Create quests, journal entries and move plan tasks</p></div>
      </div>
    </div>
  );
}
