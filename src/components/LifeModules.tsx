import { useMemo, useState, type FormEvent } from 'react';
import { Activity, Bike, Plus, Trash2, Save, Footprints } from 'lucide-react';
import type { ActivityLog, PhysicalProfile, WalletTransaction } from '../types';
import { formatDisplayDate, todayIso, makeId } from '../utils/storage';

const card = 'surface-card rounded-2xl p-5';
const field = 'input-field w-full';

export function PhysicalView({ profile, onSave }: { profile: PhysicalProfile; onSave: (p: PhysicalProfile) => void }) {
  const [draft, setDraft] = useState<PhysicalProfile>(profile);
  const update = (key: keyof PhysicalProfile, value: any) => setDraft((p) => ({ ...p, [key]: value }));
  const weightProgress = Math.max(0, Math.min(100, ((draft.currentWeightKg - draft.targetWeightKg) / (draft.currentWeightKg || 1)) * 100));
  return <div className="space-y-6">
    <header><p className="text-xs font-mono-code uppercase tracking-widest" style={{ color: 'var(--accent)' }}>Physical profile</p><h2 className="font-display text-3xl font-semibold mt-1">Your body, measured honestly.</h2><p className="text-sm mt-2" style={{ color: 'var(--text-secondary)' }}>Track real measurements and routines. No fictional attribute points.</p></header>
    <section className={card + ' space-y-4'}>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {([['Age','age'],['Height (cm)','heightCm'],['Current weight (kg)','currentWeightKg'],['Target weight (kg)','targetWeightKg']] as const).map(([label,key]) => <label key={key} className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>{label}<input className={field} type="number" value={draft[key]} onChange={e=>update(key, Number(e.target.value))}/></label>)}
      </div>
      <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>Goal deadline<input className={field} value={draft.targetLabel} onChange={e=>update('targetLabel',e.target.value)}/></label>
      <div className="rounded-xl p-4" style={{ background: 'var(--bg-elevated)' }}><div className="flex justify-between text-sm"><span>Weight goal</span><strong>{draft.currentWeightKg - draft.targetWeightKg} kg to target</strong></div><div className="h-2 rounded-full mt-3 overflow-hidden" style={{ background:'var(--heat-0)' }}><div className="h-full rounded-full" style={{ width:`${weightProgress}%`, background:'var(--accent)' }}/></div><p className="text-xs mt-2" style={{color:'var(--text-muted)'}}>Progress is calculated from your current and target weight.</p></div>
      <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>Workout frequency<input className={field} value={draft.workoutFrequency} onChange={e=>update('workoutFrequency',e.target.value)}/></label>
      <label className="block text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>Current routine<textarea className={field} rows={4} value={draft.routine.join('\n')} onChange={e=>update('routine',e.target.value.split('\n').filter(Boolean))}/></label>
      <button className="btn-primary text-sm" onClick={()=>onSave(draft)}><Save className="w-4 h-4"/> Save physical profile</button>
    </section>
  </div>;
}

export function ActivityView({ logs, onSave }: { logs: ActivityLog[]; onSave: (l: ActivityLog[]) => void }) {
  const today = todayIso();
  const current = logs.find(l=>l.date===today);
  const [walkingKm,setWalkingKm] = useState(String(current?.walkingKm ?? 0));
  const [bikeUsed,setBikeUsed] = useState(current?.bikeUsed ?? false);
  const history = useMemo(()=>[...logs].sort((a,b)=>b.date.localeCompare(a.date)),[logs]);
  const save = () => {
    const next: ActivityLog = { date:today, walkingKm:Number(walkingKm), bikeUsed, updatedAt:new Date().toISOString() };
    onSave([...logs.filter(l=>l.date!==today),next]);
  };
  return <div className="space-y-6"><header><p className="text-xs font-mono-code uppercase tracking-widest" style={{color:'var(--accent)'}}>Daily activity</p><h2 className="font-display text-3xl font-semibold mt-1">Movement, day by day.</h2><p className="text-sm mt-2" style={{color:'var(--text-secondary)'}}>Log your walking and whether you used your electric bike.</p></header>
    <section className={card+' space-y-4'}><div className="flex items-center gap-2"><Footprints className="w-5 h-5" style={{color:'var(--accent)'}}/><h3 className="font-semibold">{formatDisplayDate(today)}</h3></div>
      <label className="block text-sm space-y-2">How far did you walk today?<select className={field} value={walkingKm} onChange={e=>setWalkingKm(e.target.value)}>{[0,0.5,1,2,3,5,8].map(n=><option key={n} value={n}>{n===8?'8+ km':`${n} km`}</option>)}</select></label>
      <div className="flex items-center justify-between rounded-xl p-4" style={{background:'var(--bg-elevated)'}}><div className="flex items-center gap-3"><Bike className="w-5 h-5"/><div><p className="font-medium text-sm">Used my e-bike</p><p className="text-xs" style={{color:'var(--text-muted)'}}>For commuting or other travel</p></div></div><button type="button" onClick={()=>setBikeUsed(v=>!v)} className="rounded-full px-4 py-2 text-xs font-semibold border" style={{background:bikeUsed?'var(--accent-soft)':'transparent',color:bikeUsed?'var(--accent)':'var(--text-secondary)',borderColor:'var(--border-subtle)'}}>{bikeUsed?'Yes':'No'}</button></div>
      <button className="btn-primary text-sm" onClick={save}><Save className="w-4 h-4"/> Save today's activity</button>
    </section>
    <section className={card+' space-y-3'}><h3 className="font-semibold">Activity history</h3>{history.length===0?<p className="text-sm" style={{color:'var(--text-muted)'}}>Your activity log will appear here after your first entry.</p>:history.map(l=><div key={l.date} className="flex items-center justify-between gap-3 py-2 border-b" style={{borderColor:'var(--border-subtle)'}}><div><p className="text-sm font-medium">{formatDisplayDate(l.date)}</p><p className="text-xs" style={{color:'var(--text-muted)'}}>{l.walkingKm} km walked · E-bike {l.bikeUsed?'used':'not used'}</p></div><Activity className="w-4 h-4" style={{color:'var(--accent)'}}/></div>)}</section>
  </div>;
}

export function WalletView({ balance, transactions, onUpdate }: { balance: number; transactions: WalletTransaction[]; onUpdate: (b:number,t:WalletTransaction[])=>void }) {
  const [type,setType]=useState<'expense'|'income'>('expense');
  const [amount,setAmount]=useState(''); const [category,setCategory]=useState('Food'); const [description,setDescription]=useState('');
  const sorted=useMemo(()=>[...transactions].sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt)),[transactions]);
  const submit=(e:FormEvent)=>{e.preventDefault();const n=Number(amount);if(!Number.isFinite(n)||n<=0)return;const tx:WalletTransaction={id:makeId('tx'),type,amount:n,category,description:description.trim(),date:todayIso(),createdAt:new Date().toISOString()};onUpdate(balance+(type==='income'?n:-n),[tx,...transactions]);setAmount('');setDescription('');};
  const remove=(tx:WalletTransaction)=>onUpdate(balance+(tx.type==='income'?-tx.amount:tx.amount),transactions.filter(t=>t.id!==tx.id));
  return <div className="space-y-6"><header><p className="text-xs font-mono-code uppercase tracking-widest" style={{color:'var(--accent)'}}>Personal finance</p><h2 className="font-display text-3xl font-semibold mt-1">Wallet</h2><p className="text-sm mt-2" style={{color:'var(--text-secondary)'}}>One combined balance for cash, bank accounts and digital wallets.</p></header>
    <section className={card+' space-y-2'}><p className="text-xs font-mono-code uppercase" style={{color:'var(--text-muted)'}}>Current balance · CNY</p><p className="font-display text-4xl font-semibold" style={{color:'var(--accent)'}}>¥{balance.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})}</p><p className="text-xs" style={{color:'var(--text-muted)'}}>Starting balance: ¥3,333.00 · Combined</p></section>
    <form onSubmit={submit} className={card+' space-y-4'}><div className="flex items-center gap-2"><Plus className="w-5 h-5" style={{color:'var(--accent)'}}/><h3 className="font-semibold">Quick transaction</h3></div><div className="grid grid-cols-2 gap-2"><button type="button" className="btn-ghost" style={{borderColor:type==='expense'?'var(--accent)':'var(--border-subtle)',color:type==='expense'?'var(--accent)':'inherit'}} onClick={()=>setType('expense')}>Expense</button><button type="button" className="btn-ghost" style={{borderColor:type==='income'?'var(--accent)':'var(--border-subtle)',color:type==='income'?'var(--accent)':'inherit'}} onClick={()=>setType('income')}>Income</button></div><label className="block text-xs space-y-1" style={{color:'var(--text-secondary)'}}>Amount (¥)<input required min="0.01" step="0.01" type="number" className={field} placeholder="25.00" value={amount} onChange={e=>setAmount(e.target.value)}/></label><label className="block text-xs space-y-1" style={{color:'var(--text-secondary)'}}>Category<select className={field} value={category} onChange={e=>setCategory(e.target.value)}>{['Food','Transport','Rent','Shopping','Education','Entertainment','Health','Bills','Salary','Other'].map(c=><option key={c}>{c}</option>)}</select></label><label className="block text-xs space-y-1" style={{color:'var(--text-secondary)'}}>Description<input className={field} value={description} onChange={e=>setDescription(e.target.value)} placeholder="Lunch, groceries, bus fare..."/></label><button className="btn-primary text-sm" type="submit">Save {type}</button></form>
    <section className={card+' space-y-3'}><h3 className="font-semibold">Transaction history</h3>{sorted.length===0?<p className="text-sm" style={{color:'var(--text-muted)'}}>No transactions yet. Add your first expense or income above.</p>:sorted.map(tx=><div key={tx.id} className="flex items-center justify-between gap-3 py-2 border-b" style={{borderColor:'var(--border-subtle)'}}><div className="min-w-0"><p className="text-sm font-medium truncate">{tx.description||tx.category}</p><p className="text-xs" style={{color:'var(--text-muted)'}}>{tx.category} · {formatDisplayDate(tx.date)}</p></div><div className="flex items-center gap-3"><strong className="font-mono-code text-sm" style={{color:tx.type==='income'?'var(--accent)':'var(--text-primary)'}}>{tx.type==='income'?'+':'−'}¥{tx.amount.toFixed(2)}</strong><button type="button" aria-label="Delete transaction" className="p-1.5 rounded-lg" onClick={()=>remove(tx)}><Trash2 className="w-4 h-4"/></button></div></div>)}</section>
  </div>;
}
