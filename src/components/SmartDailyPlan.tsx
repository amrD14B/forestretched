import { useEffect, useMemo, useState } from 'react';
import { Activity, Award, BookOpen, Check, Coins, Dumbbell, Flame, MapPin, Plus, RefreshCw, Sparkles, Sun, Wallet, Zap } from 'lucide-react';
import type { AcademicSubject, QuestItem, WalletState, WalletTransaction } from '../types';
import { makeId } from '../utils/storage';

type WeatherHour = { time: string; probability: number; temperature: number; code: number };
type Props = {
  subjects: AcademicSubject[];
  quests: QuestItem[];
  wallet: WalletState;
  onUpdateQuests: (items: QuestItem[]) => void;
  onUpdateWallet: (wallet: WalletState) => void;
  onNotify: (message: string, type?: 'success' | 'info' | 'error') => void;
};

const PLAN = [
  { time: '10:30–11:00', title: 'Wake up · breakfast · briefing', kind: 'personal', icon: Sun },
  { time: '11:00–12:30', title: 'Deep work I · Discrete Mathematics', kind: 'study', icon: BookOpen },
  { time: '12:30–13:30', title: 'Lunch · reset', kind: 'break', icon: Activity },
  { time: '13:30–15:00', title: 'Deep work II · Java', kind: 'study', icon: BookOpen },
  { time: '15:00–15:30', title: 'Recovery break', kind: 'break', icon: Activity },
  { time: '15:30–17:00', title: 'Deep work III · Probability', kind: 'study', icon: BookOpen },
  { time: '17:00–18:00', title: 'Walk / bike / workout', kind: 'physical', icon: Dumbbell },
  { time: '18:00–19:00', title: 'Dinner', kind: 'break', icon: Activity },
  { time: '19:00–20:30', title: 'Deep work IV · weakest subject', kind: 'study', icon: BookOpen },
  { time: '20:30–20:45', title: 'Short break', kind: 'break', icon: Activity },
  { time: '20:45–21:45', title: 'Recall practice · problems · review', kind: 'study', icon: BookOpen },
  { time: '21:45–22:15', title: 'Wallet · expense log · daily review', kind: 'finance', icon: Wallet },
  { time: '22:15–23:30', title: 'Personal time · bonus quest', kind: 'personal', icon: Flame },
  { time: '23:30–00:00', title: 'Wind down · sleep at midnight', kind: 'break', icon: Sun },
];

function localDate() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function nextStudy(subject: AcademicSubject) {
  const unfinished = subject.chapters.find((chapter) => chapter.status !== 'completed');
  return unfinished?.title || 'Review and solve mixed problems';
}
function weatherLabel(code: number) {
  if (code === 0) return 'Clear';
  if ([1, 2].includes(code)) return 'Partly cloudy';
  if (code === 3) return 'Overcast';
  if ([45, 48].includes(code)) return 'Fog';
  if ([51, 53, 55, 56, 57].includes(code)) return 'Drizzle';
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return 'Rain';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return 'Snow';
  if ([95, 96, 99].includes(code)) return 'Thunderstorm';
  return 'Conditions';
}

export function SmartDailyPlan({ subjects, quests, wallet, onUpdateQuests, onUpdateWallet, onNotify }: Props) {
  const [weather, setWeather] = useState<WeatherHour[]>([]);
  const [weatherPlace, setWeatherPlace] = useState('Jinhua fallback');
  const [weatherBusy, setWeatherBusy] = useState(false);
  const [weatherError, setWeatherError] = useState('');
  const [expense, setExpense] = useState('');
  const [expenseNote, setExpenseNote] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('Food');
  const [showAdd, setShowAdd] = useState(false);
  const [newTask, setNewTask] = useState('');
  const today = localDate();
  const todayQuests = quests.filter((q) => q.date === today && q.scope === 'daily');
  const completed = todayQuests.filter((q) => q.status === 'completed').length;
  const progress = todayQuests.length ? Math.round((completed / todayQuests.length) * 100) : 0;
  const balance = wallet.openingBalance + wallet.transactions.reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0);
  const spentToday = wallet.transactions.filter((t) => t.date === today && t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
  const subjectOrder = useMemo(() => ['subj_discrete', 'subj_java', 'subj_prob'], []);
  const orderedSubjects = subjectOrder.map((id) => subjects.find((s) => s.id === id)).filter(Boolean) as AcademicSubject[];

  async function loadWeather() {
    setWeatherBusy(true); setWeatherError('');
    const fallback = { latitude: 29.0792, longitude: 119.6474, label: 'Jinhua' };
    const fetchAt = async (lat: number, lon: number) => {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&hourly=temperature_2m,precipitation_probability,weather_code&forecast_days=2&timezone=auto`;
      const response = await fetch(url);
      if (!response.ok) throw new Error('Weather service unavailable');
      const data = await response.json();
      const now = new Date();
      const rows: WeatherHour[] = (data.hourly.time as string[]).map((time: string, i: number) => ({
        time, probability: data.hourly.precipitation_probability?.[i] ?? 0,
        temperature: data.hourly.temperature_2m?.[i] ?? 0, code: data.hourly.weather_code?.[i] ?? 0,
      })).filter((h) => new Date(h.time).getTime() >= now.getTime()).slice(0, 12);
      setWeather(rows);
    };
    try {
      if ('geolocation' in navigator) {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 5000, maximumAge: 60 * 60 * 1000 }));
        await fetchAt(position.coords.latitude, position.coords.longitude); setWeatherPlace('Your current location');
      } else throw new Error('Location unavailable');
    } catch {
      try { await fetchAt(fallback.latitude, fallback.longitude); setWeatherPlace(fallback.label); }
      catch { setWeatherError('Could not load weather. Check your connection and try again.'); }
    }
    setWeatherBusy(false);
  }
  useEffect(() => { void loadWeather(); }, []);

  function toggleQuest(quest: QuestItem) {
    const nextStatus = quest.status === 'completed' ? 'active' : 'completed';
    onUpdateQuests(quests.map((q) => q.id === quest.id ? { ...q, status: nextStatus, completedAt: nextStatus === 'completed' ? new Date().toISOString() : undefined } : q));
    onNotify(nextStatus === 'completed' ? `Quest complete: ${quest.title}` : 'Quest reopened.', nextStatus === 'completed' ? 'success' : 'info');
  }
  function addTask() {
    if (!newTask.trim()) return;
    const item: QuestItem = { id: makeId('plan'), title: newTask.trim(), description: 'Custom mission added to today’s plan.', category: 'personal', difficulty: 'Hard', xpReward: 35, scope: 'daily', date: today, status: 'active', isCustom: true };
    onUpdateQuests([...quests, item]); setNewTask(''); setShowAdd(false); onNotify('Custom mission added.', 'success');
  }
  function logExpense() {
    const amount = Number(expense);
    if (!Number.isFinite(amount) || amount <= 0) { onNotify('Enter a valid expense amount.', 'error'); return; }
    const transaction: WalletTransaction = { id: makeId('txn'), type: 'expense', amount, category: expenseCategory, description: expenseNote.trim() || expenseCategory, date: today, createdAt: new Date().toISOString() };
    onUpdateWallet({ ...wallet, transactions: [transaction, ...wallet.transactions] });
    setExpense(''); setExpenseNote(''); onNotify(`¥${amount.toFixed(2)} expense logged.`, 'success');
  }

  const studyBlocks = PLAN.filter((block) => block.kind === 'study');
  const studyMinutes = studyBlocks.reduce((sum, block) => {
    const [start, end] = block.time.split('–');
    const toMinutes = (value: string) => { const [h, m] = value.split(':').map(Number); return h * 60 + m; };
    let duration = toMinutes(end) - toMinutes(start);
    if (duration < 0) duration += 24 * 60;
    return sum + duration;
  }, 0);
  const ringCircumference = 2 * Math.PI * 48;
  const subjectColors = ['#9BE15D', '#56CCF2', '#C084FC'];

  return <div className="space-y-6">
    {/* HERO / COMMAND CENTER */}
    <section className="relative overflow-hidden rounded-2xl p-5 md:p-7" style={{ background: 'radial-gradient(circle at 82% 18%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 34%), linear-gradient(135deg, var(--bg-elevated), var(--bg-panel, var(--bg-elevated)))', border: '1px solid var(--border-subtle)' }}>
      <div className="absolute -right-10 -top-16 w-64 h-64 rounded-full blur-3xl opacity-20" style={{ background: 'var(--accent)' }}/>
      <div className="relative grid grid-cols-1 lg:grid-cols-[1.25fr_0.75fr] gap-6 items-center">
        <div>
          <div className="flex items-center gap-2"><span className="w-2 h-2 rounded-full animate-pulse" style={{ background: 'var(--accent)' }}/><p className="ticker" style={{ color: 'var(--accent)' }}>FORESTRETCHED // MISSION CONTROL</p></div>
          <h2 className="font-display text-4xl md:text-6xl font-black tracking-tight mt-3">TAKE<br/><span style={{ color: 'var(--accent)' }}>CONTROL.</span></h2>
          <p className="mt-3 max-w-lg text-sm md:text-base" style={{ color: 'var(--text-muted)' }}>Your day is a campaign. Clear the missions, build momentum, protect your resources.</p>
          <div className="flex flex-wrap gap-2 mt-5"><span className="rounded-full px-3 py-1.5 text-xs font-semibold" style={{ background: 'var(--bg-panel)', border: '1px solid var(--border-subtle)' }}>⚔ HARDCORE MODE</span><span className="rounded-full px-3 py-1.5 text-xs" style={{ background: 'var(--bg-panel)', border: '1px solid var(--border-subtle)' }}>10:30 START</span><span className="rounded-full px-3 py-1.5 text-xs" style={{ background: 'var(--bg-panel)', border: '1px solid var(--border-subtle)' }}>7H STUDY TARGET</span></div>
        </div>
        <div className="flex items-center justify-center gap-5">
          <div className="relative w-36 h-36 md:w-44 md:h-44 shrink-0">
            <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90"><circle cx="60" cy="60" r="48" fill="none" stroke="var(--heat-0)" strokeWidth="9"/><circle cx="60" cy="60" r="48" fill="none" stroke="var(--accent)" strokeWidth="9" strokeLinecap="round" strokeDasharray={ringCircumference} strokeDashoffset={ringCircumference * (1 - progress / 100)} style={{ transition: 'stroke-dashoffset .7s ease', filter: 'drop-shadow(0 0 7px var(--accent))' }}/></svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="font-display text-4xl md:text-5xl font-black">{progress}<small className="text-xl">%</small></span><span className="ticker mt-1">CLEAR RATE</span></div>
          </div>
          <div className="space-y-3 min-w-0"><div><p className="ticker">MISSIONS CLEARED</p><p className="font-display text-3xl font-bold">{completed}<span className="text-base" style={{ color: 'var(--text-muted)' }}> / {todayQuests.length}</span></p></div><div><p className="ticker">WALLET BALANCE</p><p className="font-display text-2xl font-bold">¥{balance.toFixed(0)}</p></div><div><p className="ticker">TODAY SPENT</p><p className="font-display text-xl font-bold">¥{spentToday.toFixed(0)} <span className="text-xs" style={{ color: 'var(--text-muted)' }}>/ ¥17 food cap</span></p></div></div>
        </div>
      </div>
      <div className="relative grid grid-cols-3 gap-2 md:gap-4 mt-7 pt-5" style={{ borderTop: '1px solid var(--border-subtle)' }}>
        {[{ label: 'STUDY ALLOCATION', value: `${(studyMinutes / 60).toFixed(1)}h`, sub: 'across 5 blocks', icon: BookOpen }, { label: 'ACTIVE MISSIONS', value: String(todayQuests.filter(q => q.status === 'active').length), sub: 'awaiting clearance', icon: Flame }, { label: 'REWARD TARGET', value: '¥295', sub: 'keyboard + jacket', icon: Award }].map((item) => { const Icon = item.icon; return <div key={item.label} className="rounded-xl p-3 md:p-4" style={{ background: 'color-mix(in srgb, var(--bg-panel) 78%, transparent)', border: '1px solid var(--border-subtle)' }}><Icon className="w-4 h-4 mb-2" style={{ color: 'var(--accent)' }}/><p className="ticker text-[9px] md:text-[10px]">{item.label}</p><p className="font-display text-xl md:text-2xl font-bold mt-1">{item.value}</p><p className="text-[10px] md:text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{item.sub}</p></div>; })}
      </div>
    </section>

    {/* SUBJECT PROGRESS VISUALS */}
    <section className="space-y-3"><div className="flex items-end justify-between"><div><p className="ticker" style={{ color: 'var(--accent)' }}>ACADEMIC RADAR</p><h3 className="font-display text-2xl font-bold mt-1">Your campaign progress</h3></div><span className="ticker">3 ACTIVE SUBJECTS</span></div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">{orderedSubjects.map((subject, index) => { const done = subject.chapters.filter(c => c.status === 'completed').length; const total = subject.chapters.length; const pct = total ? Math.round(done / total * 100) : 0; const color = subjectColors[index % subjectColors.length]; return <div key={subject.id} className="rounded-2xl p-4 md:p-5 relative overflow-hidden" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}><div className="absolute -right-7 -top-8 w-28 h-28 rounded-full blur-2xl opacity-15" style={{ background: color }}/><div className="relative flex justify-between items-start gap-2"><div><p className="ticker">0{index + 1} / SUBJECT</p><h4 className="font-display text-xl font-bold mt-2">{subject.name}</h4><p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Next: {nextStudy(subject)}</p></div><div className="relative w-16 h-16 shrink-0"><svg viewBox="0 0 64 64" className="w-full h-full -rotate-90"><circle cx="32" cy="32" r="26" fill="none" stroke="var(--heat-0)" strokeWidth="5"/><circle cx="32" cy="32" r="26" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={163.36} strokeDashoffset={163.36 * (1 - pct / 100)}/></svg><span className="absolute inset-0 flex items-center justify-center text-xs font-bold">{pct}%</span></div></div><div className="mt-4"><div className="flex justify-between text-xs mb-1.5"><span style={{ color: 'var(--text-muted)' }}>CHAPTERS CLEARED</span><strong>{done}/{total}</strong></div><div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--heat-0)' }}><div className="h-full rounded-full" style={{ width: `${pct}%`, background: color, boxShadow: `0 0 10px ${color}66` }}/></div></div></div>; })}</div>
    </section>

    {/* SCHEDULE + WEATHER */}
    <section className="grid grid-cols-1 xl:grid-cols-[1.1fr_0.9fr] gap-4">
      <div className="surface-card p-5 md:p-6 space-y-4"><div className="flex items-center justify-between"><div><p className="ticker" style={{ color: 'var(--accent)' }}>DAILY OPERATIONS</p><h3 className="font-display text-2xl font-bold mt-1">Mission timeline</h3></div><span className="ticker">10:30 → 00:00</span></div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">{PLAN.map((block, i) => { const Icon = block.icon; const palette: Record<string, string> = { study: '#56CCF2', physical: '#9BE15D', finance: '#F6C85F', personal: '#C084FC', break: 'var(--text-muted)' }; const tint = palette[block.kind]; return <div key={block.time} className="relative flex gap-3 rounded-xl p-3 overflow-hidden" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}><div className="w-1 rounded-full shrink-0" style={{ background: tint }}/><div className="min-w-0 flex-1"><div className="flex items-center justify-between gap-2"><span className="font-mono-code text-[11px]" style={{ color: tint }}>{block.time}</span><span className="text-[9px] tracking-widest" style={{ color: 'var(--text-muted)' }}>{block.kind.toUpperCase()}</span></div><div className="flex items-center gap-2 mt-1.5"><Icon className="w-4 h-4 shrink-0" style={{ color: tint }}/><span className="text-xs font-semibold">{block.title}</span></div></div><span className="font-display text-lg opacity-20">{String(i + 1).padStart(2, '0')}</span></div>; })}</div>
      </div>
      <div className="space-y-4"><div className="surface-card p-5 md:p-6 space-y-4"><div className="flex items-center justify-between"><div><p className="ticker" style={{ color: 'var(--accent)' }}>WEATHER INTELLIGENCE</p><h3 className="font-display text-2xl font-bold mt-1">Rain radar</h3></div><button className="btn-ghost !p-2" onClick={() => void loadWeather()} title="Refresh weather"><RefreshCw className={`w-4 h-4 ${weatherBusy ? 'animate-spin' : ''}`}/></button></div><div className="flex items-center justify-between text-xs" style={{ color: 'var(--text-muted)' }}><span className="flex items-center gap-1"><MapPin className="w-3 h-3"/>{weatherPlace}</span><span>Next 12 hours · Open-Meteo</span></div>
          {weatherError && <p className="text-sm text-amber-400">{weatherError}</p>}{!weather.length && !weatherError && <p className="text-sm" style={{ color: 'var(--text-muted)' }}>Loading forecast…</p>}
          {!!weather.length && <><div className="flex items-end justify-between gap-1 h-36 pt-3">{weather.slice(0, 12).map((hour) => { const height = Math.max(5, hour.probability); return <div key={hour.time} className="flex-1 h-full flex flex-col items-center justify-end gap-1"><span className="text-[9px] font-mono-code">{hour.probability}%</span><div className="w-full max-w-7 rounded-t-md relative overflow-hidden" style={{ height: `${height}%`, minHeight: '5px', background: hour.probability >= 60 ? '#4D9DE0' : hour.probability >= 30 ? '#75B9E7' : 'var(--accent)', opacity: .9 }}><div className="absolute inset-0 bg-white/10"/></div><span className="text-[9px]" style={{ color: 'var(--text-muted)' }}>{new Date(hour.time).toLocaleTimeString([], { hour: 'numeric' }).replace(' ', '')}</span></div>; })}</div><div className="flex items-center gap-4 text-[10px]" style={{ color: 'var(--text-muted)' }}><span className="flex items-center gap-1"><i className="w-2 h-2 rounded-full" style={{ background: 'var(--accent)' }}/> Low</span><span className="flex items-center gap-1"><i className="w-2 h-2 rounded-full bg-sky-400"/> Moderate</span><span className="flex items-center gap-1"><i className="w-2 h-2 rounded-full bg-blue-500"/> High rain chance</span></div></>}
        </div>
        <div className="surface-card p-5 space-y-3"><div className="flex items-center justify-between"><div><p className="ticker" style={{ color: 'var(--accent)' }}>RESOURCE MONITOR</p><h3 className="font-display text-xl font-bold mt-1">Daily food allowance</h3></div><Coins className="w-5 h-5" style={{ color: 'var(--accent)' }}/></div><div className="flex items-end justify-between"><strong className="font-display text-3xl">¥{spentToday.toFixed(0)}<span className="text-base" style={{ color: 'var(--text-muted)' }}> / 17</span></strong><span className="text-xs" style={{ color: spentToday > 17 ? '#ef7777' : 'var(--text-muted)' }}>{Math.max(0, 17 - spentToday).toFixed(0)} yuan left</span></div><div className="h-3 rounded-full overflow-hidden" style={{ background: 'var(--heat-0)' }}><div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, spentToday / 17 * 100)}%`, background: spentToday > 17 ? '#e05b5b' : 'linear-gradient(90deg, var(--accent), #56CCF2)' }}/></div><div className="grid grid-cols-[1fr_1fr_auto] gap-2"><input className="input-field min-w-0" type="number" min="0.01" step="0.01" value={expense} onChange={e => setExpense(e.target.value)} placeholder="¥ amount"/><select className="input-field min-w-0" value={expenseCategory} onChange={e => setExpenseCategory(e.target.value)}><option>Food</option><option>Transport</option><option>Shopping</option><option>Education</option><option>Entertainment</option><option>Other</option></select><button className="btn-primary" onClick={logExpense}>Log</button></div><input className="input-field w-full" value={expenseNote} onChange={e => setExpenseNote(e.target.value)} placeholder="What was it for?"/></div>
      </div>
    </section>

    {/* QUEST CARDS */}
    <section className="space-y-3"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="ticker" style={{ color: 'var(--accent)' }}>QUEST REGISTER</p><h3 className="font-display text-2xl font-bold mt-1">Today's missions</h3></div><button className="btn-primary flex items-center gap-2" onClick={() => setShowAdd(v => !v)}><Plus className="w-4 h-4"/> Add mission</button></div>
      {showAdd && <div className="surface-card p-3 flex gap-2"><input className="input-field flex-1" value={newTask} onChange={e => setNewTask(e.target.value)} onKeyDown={e => e.key === 'Enter' && addTask()} placeholder="Describe a mission…"/><button className="btn-primary" onClick={addTask}>Add</button></div>}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">{todayQuests.map((quest, i) => <button key={quest.id} onClick={() => toggleQuest(quest)} className="text-left rounded-2xl p-4 transition-all hover:-translate-y-1" style={{ background: 'var(--bg-elevated)', border: `1px solid ${quest.status === 'completed' ? 'var(--accent)' : 'var(--border-subtle)'}`, boxShadow: quest.status === 'completed' ? '0 0 18px color-mix(in srgb, var(--accent) 12%, transparent)' : 'none' }}><div className="flex justify-between items-center"><span className="ticker">MISSION {String(i + 1).padStart(2, '0')}</span><span className="rounded-full px-2 py-1 text-[9px] tracking-widest" style={{ background: quest.status === 'completed' ? 'var(--accent)' : 'var(--bg-panel)', color: quest.status === 'completed' ? 'var(--bg)' : 'var(--text-muted)' }}>{quest.status === 'completed' ? 'CLEARED' : 'IN PROGRESS'}</span></div><div className="flex gap-3 mt-4"><div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'color-mix(in srgb, var(--accent) 13%, transparent)', color: 'var(--accent)' }}>{quest.status === 'completed' ? <Check className="w-5 h-5"/> : <Zap className="w-5 h-5"/>}</div><div className="min-w-0"><p className={`font-semibold ${quest.status === 'completed' ? 'line-through opacity-60' : ''}`}>{quest.title}</p><p className="text-xs mt-1 line-clamp-2" style={{ color: 'var(--text-muted)' }}>{quest.description}</p></div></div><div className="flex justify-between items-center mt-4 pt-3" style={{ borderTop: '1px solid var(--border-subtle)' }}><span className="ticker">{quest.category.toUpperCase()} · {quest.difficulty.toUpperCase()}</span><span className="font-display font-bold" style={{ color: 'var(--accent)' }}>+{quest.xpReward} XP</span></div></button>)}</div>
      {!todayQuests.length && <div className="surface-card p-8 text-center"><div className="w-14 h-14 rounded-2xl mx-auto flex items-center justify-center" style={{ background: 'var(--bg-elevated)', color: 'var(--accent)' }}><Sparkles className="w-7 h-7"/></div><h4 className="font-display text-xl font-bold mt-3">Your board is clear.</h4><p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>Add your first mission or let the daily quest engine populate tomorrow's campaign.</p></div>}
    </section>

    {/* REWARD VISUALS */}
    <section className="grid grid-cols-1 md:grid-cols-2 gap-3"><div className="rounded-2xl p-5 relative overflow-hidden" style={{ background: 'linear-gradient(120deg, color-mix(in srgb, var(--accent) 16%, var(--bg-elevated)), var(--bg-elevated))', border: '1px solid var(--border-subtle)' }}><div className="absolute -right-6 -bottom-10 text-8xl opacity-10">🎹</div><p className="ticker">REWARD 01 / MUSIC</p><h3 className="font-display text-2xl font-bold mt-2">Musical keyboard</h3><p className="font-display text-3xl font-black mt-2">¥145</p><div className="h-2 rounded-full mt-4 overflow-hidden" style={{ background: 'var(--heat-0)' }}><div className="h-full" style={{ width: '0%', background: 'var(--accent)' }}/></div><p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>Savings progress will fill as you record transfers into your reward fund.</p></div><div className="rounded-2xl p-5 relative overflow-hidden" style={{ background: 'linear-gradient(120deg, color-mix(in srgb, #56CCF2 15%, var(--bg-elevated)), var(--bg-elevated))', border: '1px solid var(--border-subtle)' }}><div className="absolute -right-6 -bottom-10 text-8xl opacity-10">🧥</div><p className="ticker">REWARD 02 / STYLE</p><h3 className="font-display text-2xl font-bold mt-2">Leather jacket</h3><p className="font-display text-3xl font-black mt-2">≤ ¥150</p><div className="h-2 rounded-full mt-4 overflow-hidden" style={{ background: 'var(--heat-0)' }}><div className="h-full" style={{ width: '0%', background: '#56CCF2' }}/></div><p className="text-xs mt-2" style={{ color: 'var(--text-muted)' }}>Unlock only when essentials and your emergency reserve are covered.</p></div></section>
  </div>;
}
