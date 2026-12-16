import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { AuthScreen } from './components/AuthScreen';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentType,
  type FC,
  type FormEvent,
} from 'react';
import {
  Activity,
  Bot,
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  CalendarClock,
  Circle,
  Database,
  Dumbbell,
  Edit3,
  Flame,
  Home,
  Image as ImageIcon,
  Layers,
  MapPin,
  Menu,
  Moon,
  Plus,
  Search,
  Sparkles,
  Snowflake,
  Sun,
  Terminal,
  Trash2,
  TrendingUp,
  Upload,
  User,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import type {
  ArchiveData,
  DailyEntry,
  MemoryItem,
  NavSection,
  PlayerSystemState,
  ThemeMode,
  ToastMessage,
  WeeklyReflection,
} from './types';
import {
  formatDisplayDate,
  loadArchive,
  makeId,
  saveArchive,
  todayIso,
} from './utils/storage';
import { createInitialArchive } from './data/sampleData';
import { compressImageFile } from './utils/imageCompression';
import { calculateSystemState, computeWalletBalance } from './utils/leveling';
import { rolloverDailyQuestsIfNeeded } from './utils/quests';
import { StatusWindow } from './components/StatusWindow';
import { QuestBoard } from './components/QuestBoard';
import { AcademicModule } from './components/AcademicModule';
import { PhysicalModule } from './components/PhysicalModule';
import { ActivityModule } from './components/ActivityModule';
import { WalletModule } from './components/WalletModule';
import { CalendarHeatmap } from './components/CalendarHeatmap';
import { Lightbox } from './components/Lightbox';
import { SearchModal } from './components/SearchModal';
import { BackupModal } from './components/BackupModal';
import { LevelUpModal } from './components/LevelUpModal';
import { StatRadar } from './components/StatRadar';
import { RankEmblem, tierForLevel } from './components/RankEmblem';
import { PlanView } from './components/PlanView';
import { PenaltyModal } from './components/PenaltyVault';
import { judgePenalties, needsJudgement } from './utils/penalty';
import { listPhotoIds } from './utils/photoVault';
import { CountUp, RingGauge, Sparkline } from './components/Widgets';
import { SmartPlanModule } from './components/SmartPlanModule';
import { OverviewPlanPanel } from './components/OverviewPlanPanel';
import { WeatherStrip } from './components/WeatherStrip';
import { JarvisAssistant } from './components/JarvisAssistant';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: ComponentType<{ className?: string }> }> = [
  { id: 'overview', label: 'Overview', icon: Home },
  { id: 'status', label: 'Progress', icon: TrendingUp },
  { id: 'plan', label: 'My Plan', icon: CalendarClock },
  { id: 'today', label: 'Today', icon: Calendar },
  { id: 'physical', label: 'Physical', icon: Dumbbell },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'learning', label: 'Learning', icon: BookOpen },
  { id: 'wallet', label: 'Wallet', icon: Wallet },
  { id: 'memories', label: 'Memories', icon: ImageIcon },
  { id: 'weeks', label: 'Weekly Review', icon: Layers },
  { id: 'whoami', label: 'Personal Profile', icon: User },
  { id: 'evolution', label: 'Insights', icon: Activity },
  { id: 'jarvis', label: 'ELSA', icon: Bot },
];

const QUICK_TABS: NavSection[] = ['overview', 'today', 'learning', 'wallet'];

const LiveClock: FC = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const secs = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const pct = Math.round((secs / 86400) * 100);
  return (
    <div className="space-y-1.5 px-1">
      <div className="flex items-baseline justify-between">
        <span className="font-display text-3xl leading-none" style={{ fontWeight: 800 }}>
          {now.toLocaleTimeString('en-GB')}
        </span>
        <span className="ticker">day {pct}%</span>
      </div>
      <div className="w-full h-1.5 overflow-hidden" style={{ backgroundColor: 'var(--heat-0)' }}>
        <div className="h-full" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};

const Ticker: FC<{ items: string[] }> = ({ items }) => {
  const line = items.join('   ///   ');
  return (
    <div className="marquee" aria-hidden="true">
      <div className="marquee-track">
        <span>{line}   ///   </span>
        <span>{line}   ///   </span>
      </div>
    </div>
  );
};

const THEMES: Array<{ id: ThemeMode; label: string; icon: ComponentType<{ className?: string }> }> = [
  { id: 'hologram', label: 'Ember', icon: Terminal },
  { id: 'abyssal', label: 'Toxic', icon: Sparkles },
  { id: 'calm', label: 'Forest', icon: Moon },
  { id: 'editorial', label: 'Paper', icon: Sun },
  { id: 'frost', label: 'Frost', icon: Snowflake },
];

function parseCommaList(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseLineList(raw: string): string[] {
  return raw
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
}

export default function App() {
  const [archive, setArchive] = useState<ArchiveData>(() => loadArchive());
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [cloudReady, setCloudReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState('Connecting...');
  const [syncError, setSyncError] = useState('');
  const [section, setSection] = useState<NavSection>('jarvis');
  const [selectedDate, setSelectedDate] = useState<string>(() => todayIso());
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [levelUpEvent, setLevelUpEvent] = useState<{ prev: number; next: number } | null>(null);

  useEffect(() => {
    let active = true;

    const loadUserArchive = async (currentSession: Session | null) => {
      if (!active) return;
      setCloudReady(false);
      setSyncError('');

      if (!currentSession) {
        setSession(null);
        setSyncStatus('Signed out');
        setCloudReady(false);
        return;
      }

      setSession(currentSession);
      setSyncStatus('Loading cloud archive...');

      const { data, error } = await supabase
        .from('user_archives')
        .select('archive')
        .eq('user_id', currentSession.user.id)
        .maybeSingle();

      if (!active) return;

      if (error) {
        setSyncError(error.message);
        setSyncStatus('Sync error');
        setCloudReady(false);
        return;
      }

      if (data?.archive) {
        setArchive(data.archive as ArchiveData);
        setSyncStatus('Cloud archive loaded');
      } else {
        const { error: insertError } = await supabase
          .from('user_archives')
          .upsert({
            user_id: currentSession.user.id,
            archive,
            updated_at: new Date().toISOString(),
          });

        if (!active) return;
        if (insertError) {
          setSyncError(insertError.message);
          setSyncStatus('Sync error');
          setCloudReady(false);
          return;
        }
        setSyncStatus('Cloud backup created');
      }

      setCloudReady(true);
    };

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setSyncError(error.message);
        setSyncStatus('Authentication error');
        setAuthLoading(false);
        return;
      }
      void loadUserArchive(data.session);
      setAuthLoading(false);
    }).catch((error: unknown) => {
      if (!active) return;
      setSyncError(error instanceof Error ? error.message : 'Could not connect to authentication service.');
      setSyncStatus('Authentication error');
      setAuthLoading(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      void loadUserArchive(nextSession);
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  // archive is intentionally excluded: this effect runs only for auth changes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const system = useMemo(() => calculateSystemState(archive), [archive]);
  const prevLevelRef = useRef<number>(system.level);
  const suppressNextLevelUpRef = useRef<boolean>(false);

  // Automatic local-midnight daily quest rollover check
  useEffect(() => {
    const checkRollover = () => {
      setArchive((prev) => {
        const { updated, didReset } = rolloverDailyQuestsIfNeeded(prev);
        if (didReset) {
          pushToast('New day detected — daily quests refreshed & yesterday archived.', 'info');
        }
        return didReset ? updated : prev;
      });
    };
    const interval = setInterval(checkRollover, 60_000);
    return () => clearInterval(interval);
  }, []);

  // Trigger dramatic Level-Up notification when real XP elevates level
  useEffect(() => {
    const prev = prevLevelRef.current;
    if (suppressNextLevelUpRef.current) {
      suppressNextLevelUpRef.current = false;
      prevLevelRef.current = system.level;
      return;
    }
    if (system.level > prev) {
      setLevelUpEvent({ prev, next: system.level });
    }
    prevLevelRef.current = system.level;
  }, [system.level]);

  // Floating +XP feedback whenever total XP rises
  const prevXpRef = useRef<number>(system.totalXp);
  const [xpPop, setXpPop] = useState<{ amount: number; key: number } | null>(null);
  useEffect(() => {
    const delta = system.totalXp - prevXpRef.current;
    prevXpRef.current = system.totalXp;
    if (delta > 0 && delta <= 1000) {
      setXpPop({ amount: delta, key: Date.now() });
      const t = setTimeout(() => setXpPop(null), 1900);
      return () => clearTimeout(t);
    }
  }, [system.totalXp]);

  // Optional "reduce effects" switch (scanlines, grain, motion)
  const [fxOff, setFxOff] = useState<boolean>(() => {
    try {
      return localStorage.getItem('forestretched_fx_off') !== '0';
    } catch {
      return true;
    }
  });
  useEffect(() => {
    document.documentElement.setAttribute('data-fx', fxOff ? 'off' : 'on');
    try {
      localStorage.setItem('forestretched_fx_off', fxOff ? '1' : '0');
    } catch {
      /* storage unavailable: setting just won't persist */
    }
  }, [fxOff]);

  // Rank tier drives how elaborate the UI chrome becomes
  const tier = tierForLevel(system.level);
  useEffect(() => {
    document.documentElement.setAttribute('data-tier', String(tier));
  }, [tier]);

  useEffect(() => {
    document.documentElement.setAttribute('data-streak', String(system.activeStreakDays));
  }, [system.activeStreakDays]);

  // Smart Daily Plan: midnight judgement for the penalty vault
  const [dayKey, setDayKey] = useState(() => todayIso());
  useEffect(() => {
    const id = window.setInterval(() => setDayKey(todayIso()), 30_000);
    return () => window.clearInterval(id);
  }, []);
  const judgingRef = useRef(false);
  useEffect(() => {
    const plan = archive.plan;
    if (!plan || !cloudReady || judgingRef.current) return;
    if (!needsJudgement(plan, dayKey)) return;
    judgingRef.current = true;
    void (async () => {
      let ids: string[] = [];
      try {
        ids = await listPhotoIds();
      } catch {
        ids = [];
      }
      setArchive((prev) => {
        if (!prev.plan) return prev;
        const res = judgePenalties(prev.plan, todayIso(), ids);
        return res ? { ...prev, plan: res } : prev;
      });
      judgingRef.current = false;
    })();
  }, [archive.plan, dayKey, cloudReady]);

  const updateArchive = (fn: (a: ArchiveData) => ArchiveData) => setArchive((prev) => fn(prev));
  const resolvePhoto = (photoId: string) =>
    setArchive((prev) =>
      prev.plan ? { ...prev, plan: { ...prev.plan, pendingDeletions: prev.plan.pendingDeletions.filter((x) => x !== photoId) } } : prev,
    );

  // Swipe left/right between sections on phones
  const touchRef = useRef<{ x: number; y: number } | null>(null);

  // Apply theme attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', archive.theme);
  }, [archive.theme]);

  // Persist to localStorage
  useEffect(() => {
    const res = saveArchive(archive);
    if (!res.ok && res.error) {
      pushToast(res.error, 'error');
    }
  }, [archive]);

  // Sync archive changes to the signed-in user's private Supabase row.
  useEffect(() => {
    if (!session || !cloudReady) return;

    const timer = window.setTimeout(async () => {
      setSyncStatus('Syncing...');
      const { error } = await supabase
        .from('user_archives')
        .upsert({
          user_id: session.user.id,
          archive,
          updated_at: new Date().toISOString(),
        });

      if (error) {
        setSyncError(error.message);
        setSyncStatus('Sync error');
      } else {
        setSyncError('');
        setSyncStatus('All changes synced');
      }
    }, 900);

    return () => window.clearTimeout(timer);
  }, [archive, session, cloudReady]);

  // Cmd/Ctrl + K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const pushToast = (text: string, type: ToastMessage['type'] = 'info') => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, text, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  };

  const jumpToDay = (isoDate: string) => {
    setSelectedDate(isoDate);
    setSection('today');
    setMobileNavOpen(false);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(archive, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forestretched-system-backup-${todayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Exported full system backup (.json)', 'success');
  };

  const handleFactoryReset = () => {
    suppressNextLevelUpRef.current = true;
    const fresh = createInitialArchive();
    setArchive(fresh);
    pushToast('System reset cleanly to Level 1 · 0 XP.', 'info');
  };

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }, []);

  if (authLoading) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <section className="system-frame auth-loading-card">
          <p className="ticker">FORESTRETCHED</p>
          <h1>Connecting to your account</h1>
          <p>Please wait while your sign-in session is checked.</p>
        </section>
      </main>
    );
  }

  if (!session) {
    return <AuthScreen />;
  }

  if (!cloudReady) {
    return (
      <main className="startup-screen">
        <section className="startup-card">
          <div className="startup-mark"><LeafMark /></div>
          <p className="startup-eyebrow">FORESTRETCHED · PERSONAL ARCHIVE</p>
          <h1>{syncError ? 'Your archive could not load' : 'Preparing your workspace'}</h1>
          <p className="startup-description">
            {syncError
              ? 'Your sign-in is active, but Forestretched could not retrieve your cloud archive. Your saved cloud data has not been deleted.'
              : 'Connecting your account and loading your saved entries.'}
          </p>
          {syncError && <div className="startup-error" role="alert">{syncError}</div>}
          <div className="startup-actions">
            <button className="startup-primary" type="button" onClick={() => window.location.reload()}>
              {syncError ? 'Try again' : 'Reload workspace'}
            </button>
            <button className="startup-secondary" type="button" onClick={() => void supabase.auth.signOut()}>
              Sign out
            </button>
          </div>
          <span className="startup-footnote">Your archive stays private to your account.</span>
        </section>
      </main>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Mobile Header */}
      <header
        className="lg:hidden sticky top-0 z-30 flex items-center justify-between px-4 py-3 border-b backdrop-blur-md"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileNavOpen(true)}
            aria-label="Open navigation"
            className="p-2 rounded-lg border"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <Menu className="w-4 h-4" />
          </button>
          <div>
            <span className="font-display text-xl block leading-none" style={{ fontWeight: 900 }}>
              Forestretched
            </span>
            <span className="text-[10px] font-mono-code" style={{ color: 'var(--accent)' }}>
              LV.{String(system.level).padStart(2, '0')} · {system.rank.label} · {system.totalXp} XP
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search system"
            className="p-2 rounded-lg border"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <Search className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setBackupOpen(true)}
            aria-label="Backup"
            className="p-2 rounded-lg border"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <Database className="w-4 h-4" />
          </button>
        </div>
      </header>

      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Sidebar Navigation */}
      <aside
        className={`rail fixed lg:sticky top-0 left-0 z-40 h-screen w-72 shrink-0 flex flex-col justify-between p-4 border-r transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="space-y-3.5 overflow-y-auto pr-1">
          <div className="flex items-center justify-between px-2 pt-1">
            <div>
              <h1 className="wordmark">
                <span className="w-top">Fore</span>
                <span className="w-bot">stretched</span>
              </h1>
              <p className="ticker pt-2" style={{ color: 'var(--accent)' }}>
                // the real-life system
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden p-1.5 rounded-lg"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="workspace-profile">
            <div className="workspace-avatar"><User size={19}/></div>
            <div><strong>{archive.profile.name || 'Your workspace'}</strong><span>Personal life archive</span></div>
          </div>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs transition hover:opacity-90"
            style={{
              backgroundColor: 'var(--bg-elevated)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)',
            }}
          >
            <span className="inline-flex items-center gap-2">
              <Search className="w-3.5 h-3.5" />
              Search your archive...
            </span>
            <kbd className="font-mono-code text-[10px] px-1.5 py-0.5 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>
              ⌘K
            </kbd>
          </button>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-active={active}
                  onClick={() => {
                    setSection(item.id);
                    setMobileNavOpen(false);
                  }}
                  className="nav-item"
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Theme Switcher + Backup */}
        <div className="space-y-2.5 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div
            className="grid grid-cols-4 gap-1 p-1 rounded-xl border"
            style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            {THEMES.map((t) => {
              const Icon = t.icon;
              const active = archive.theme === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setArchive((prev) => ({ ...prev, theme: t.id }))}
                  title={t.label}
                  className="flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-lg text-[9px] font-mono-code transition"
                  style={{
                    backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                    color: active ? 'var(--accent)' : 'var(--text-muted)',
                    border: active ? '1px solid var(--border-subtle)' : '1px solid transparent',
                  }}
                >
                  <Icon className="w-3 h-3" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>



          <div className="rounded-xl border p-3 space-y-2 text-xs" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono-code" style={{ color: 'var(--accent)' }}>CLOUD SYNC</span>
              <span style={{ color: syncError ? '#f87171' : 'var(--text-muted)' }}>{syncStatus}</span>
            </div>
            {syncError && <p className="break-words text-red-400">{syncError}</p>}
            <p className="truncate" style={{ color: 'var(--text-muted)' }}>{session.user.email}</p>
            <button type="button" onClick={() => supabase.auth.signOut()} className="btn-ghost w-full justify-center text-xs">
              Sign out
            </button>
          </div>

          <button type="button" onClick={() => setBackupOpen(true)} className="btn-ghost w-full justify-between text-xs">
            <span className="inline-flex items-center gap-2">
              <Database className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              Backup & Storage
            </span>
            <ArrowRight className="w-3.5 h-3.5 opacity-60" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main
        className="app-main flex-1 min-w-0 px-5 sm:px-8 pt-6 pb-28 sm:pt-8 lg:pb-8 max-w-[1500px] mx-auto w-full"
        onTouchStart={(e) => {
          touchRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchEnd={(e) => {
          const start = touchRef.current;
          touchRef.current = null;
          if (!start || window.innerWidth >= 1024) return;
          if ((e.target as Element).closest('input,textarea,select,.overflow-x-auto')) return;
          const dx = e.changedTouches[0].clientX - start.x;
          const dy = e.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) < 110 || Math.abs(dy) > 60) return;
          const idx = NAV_ITEMS.findIndex((n) => n.id === section);
          const next = NAV_ITEMS[idx + (dx < 0 ? 1 : -1)];
          if (next) setSection(next.id);
        }}
      >
        <div key={`wipe-${section}`} className="wipe" aria-hidden="true" />

        <header className="masthead">
          <h2 className="masthead-title">
            {NAV_ITEMS.find((n) => n.id === section)?.label ?? 'Insights'}
          </h2>
          <div className="ticker text-right hidden sm:block leading-relaxed">
            <div>{formatDisplayDate(todayIso())}</div>
            <div style={{ color: 'var(--accent)' }}>
              {system.activeStreakDays} DAY STREAK
            </div>
          </div>
        </header>
        <div key={section} className="fade-in-panel">
          {section === 'overview' && (
            <OverviewDashboard
              archive={archive}
              system={system}
              greeting={greeting}
              onNavigate={setSection}
              onJumpToDay={jumpToDay}
              onUpdateMainQuest={(mainQuest) => setArchive((prev) => ({ ...prev, mainQuest }))}
              onUpdateDailyQuests={(dailyQuests) => setArchive((prev) => ({ ...prev, dailyQuests }))}
              onUpdatePersistentQuests={(persistentQuests) => setArchive((prev) => ({ ...prev, persistentQuests }))}
              onNotify={pushToast}
            />
          )}

          {section === 'status' && (
            <StatusWindow
              archive={archive}
              system={system}
              onEquipTitle={(titleId) => {
                setArchive((prev) => ({ ...prev, equippedTitleId: titleId }));
                const chosen = system.titles.find((t) => t.id === titleId);
                if (chosen) pushToast(`Equipped Title: "${chosen.name}"`, 'success');
              }}
            />
          )}

          {section === 'plan' && (
            <PlanView archive={archive} today={dayKey} onUpdateArchive={updateArchive} onNotify={pushToast} system={system} />
          )}

          {section === 'today' && (
            <>
            <SmartPlanModule
              balance={computeWalletBalance(archive.wallet)}
              planHistory={archive.planHistory ?? {}}
              subjects={archive.subjects}
              onUpdatePlanHistory={(planHistory) => setArchive((prev) => ({ ...prev, planHistory }))}
              onNotify={pushToast}
            />
            <TodayView
              entries={archive.dailyEntries}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              onSaveEntry={(entry) => {
                setArchive((prev) => {
                  const exists = prev.dailyEntries.some((e) => e.id === entry.id);
                  return {
                    ...prev,
                    dailyEntries: exists
                      ? prev.dailyEntries.map((e) => (e.id === entry.id ? entry : e))
                      : [entry, ...prev.dailyEntries],
                  };
                });
                pushToast(`Saved journal for ${formatDisplayDate(entry.date)}`, 'success');
              }}
              onDeleteEntry={(id) => {
                setArchive((prev) => ({
                  ...prev,
                  dailyEntries: prev.dailyEntries.filter((e) => e.id !== id),
                }));
                pushToast('Daily entry deleted.', 'info');
              }}
              onNotify={pushToast}
            />
            </>
          )}

          {section === 'physical' && (
            <PhysicalModule
              profile={archive.physicalProfile}
              activityLogs={archive.activityLogs}
              workoutDaysThisWeek={system.workoutDaysThisWeek}
              onSaveProfile={(physicalProfile) => setArchive((prev) => ({ ...prev, physicalProfile }))}
              onNotify={pushToast}
            />
          )}

          {section === 'activity' && (
            <ActivityModule
              logs={archive.activityLogs}
              onSaveLogs={(activityLogs) => setArchive((prev) => ({ ...prev, activityLogs }))}
              onNotify={pushToast}
            />
          )}

          {section === 'learning' && (
            <AcademicModule
              subjects={archive.subjects}
              studySessions={archive.studySessions}
              studyStreakDays={system.studyStreakDays}
              onUpdateSubjects={(subjects) => setArchive((prev) => ({ ...prev, subjects }))}
              onLogStudySession={(session) =>
                setArchive((prev) => ({ ...prev, studySessions: [session, ...prev.studySessions] }))
              }
              onNotify={pushToast}
            />
          )}

          {section === 'wallet' && (
            <WalletModule
              wallet={archive.wallet}
              onUpdateWallet={(wallet) => setArchive((prev) => ({ ...prev, wallet }))}
              onNotify={pushToast}
            />
          )}

          {section === 'memories' && (
            <MemoriesView
              memories={archive.memories}
              onUpdateMemories={(memories) => setArchive((prev) => ({ ...prev, memories }))}
              onNotify={pushToast}
            />
          )}

          {section === 'weeks' && (
            <WeeksView
              weeks={archive.weeks}
              onUpdateWeeks={(weeks) => setArchive((prev) => ({ ...prev, weeks }))}
              onNotify={pushToast}
            />
          )}

          {section === 'whoami' && (
            <WhoAmIView
              profile={archive.profile}
              onSaveProfile={(profile) => {
                setArchive((prev) => ({ ...prev, profile }));
                pushToast('Personal profile updated.', 'success');
              }}
              onNotify={pushToast}
            />
          )}

          {section === 'evolution' && (
            <EvolutionView archive={archive} onJumpToDay={jumpToDay} />
          )}

          {section === 'jarvis' && session && (
            <JarvisAssistant archive={archive} accessToken={session.access_token} userId={session.user.id} onUpdateArchive={updateArchive} />
          )}
        </div>
      </main>

      {/* Phone tab bar */}
      <nav className="tabbar lg:hidden" aria-label="Primary">
        {NAV_ITEMS.filter((n) => QUICK_TABS.includes(n.id)).map((item) => {
          const Icon = item.icon;
          return (
            <button key={item.id} type="button" data-active={section === item.id} onClick={() => setSection(item.id)}>
              <Icon className="w-5 h-5" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button type="button" onClick={() => setMobileNavOpen(true)}>
          <Menu className="w-5 h-5" />
          <span>More</span>
        </button>
      </nav>

      {/* Global Modals */}
      <SearchModal
        open={searchOpen}
        archive={archive}
        onClose={() => setSearchOpen(false)}
        onJumpToDay={jumpToDay}
        onNavigate={setSection}
      />

      <BackupModal
        open={backupOpen}
        onClose={() => setBackupOpen(false)}
        onExport={handleExportJson}
        onImport={(imported) => {
          suppressNextLevelUpRef.current = true;
          setArchive(rolloverDailyQuestsIfNeeded(imported).updated);
        }}
        onFactoryReset={handleFactoryReset}
        onNotify={pushToast}
      />

      {archive.plan && archive.plan.pendingDeletions.length > 0 && (
        <PenaltyModal plan={archive.plan} onResolved={resolvePhoto} />
      )}

      {levelUpEvent && (
        <LevelUpModal
          prevLevel={levelUpEvent.prev}
          newLevel={levelUpEvent.next}
          rank={system.rank}
          onClose={() => setLevelUpEvent(null)}
        />
      )}

      {xpPop && (
        <div key={xpPop.key} className="xp-pop font-display" aria-live="polite">
          +{xpPop.amount} XP
        </div>
      )}

      {/* Toasts */}
      <div className="fixed bottom-20 lg:bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="system-frame toast-in px-4 py-2.5 text-xs font-medium flex items-center gap-2"
            style={{
              borderColor:
                t.type === 'error'
                  ? 'var(--danger)'
                  : t.type === 'success'
                    ? 'var(--border-strong)'
                    : 'var(--border-subtle)',
            }}
          >
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{
                backgroundColor:
                  t.type === 'error'
                    ? 'var(--danger)'
                    : t.type === 'success'
                      ? 'var(--accent)'
                      : 'var(--text-muted)',
              }}
            />
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============================================================================
   1. OVERVIEW DASHBOARD
   Hierarchy: 3D Core -> Level/Rank -> Main Quest -> Daily Quests -> Academic, Physical, Wallet, Achievements
============================================================================ */
const PiggyBankIcon: FC = () => <Wallet size={18}/>;
const LeafMark: FC = () => <svg viewBox="0 0 40 40" aria-hidden="true"><path d="M31 7C17 7 8 14 8 25c0 5 4 8 8 8C27 33 33 20 31 7Z" fill="none" stroke="currentColor" strokeWidth="1.7"/><path d="M9 32c5-8 10-12 18-18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round"/></svg>

interface OverviewDashboardProps {
  archive: ArchiveData;
  system: PlayerSystemState;
  greeting: string;
  onNavigate: (sec: NavSection) => void;
  onJumpToDay: (iso: string) => void;
  onUpdateMainQuest: (mq: ArchiveData['mainQuest']) => void;
  onUpdateDailyQuests: (qs: ArchiveData['dailyQuests']) => void;
  onUpdatePersistentQuests: (qs: ArchiveData['persistentQuests']) => void;
  onNotify: (text: string, type?: 'info' | 'success' | 'error') => void;
}

const OverviewDashboard: FC<OverviewDashboardProps> = ({
  archive,
  system,
  greeting,
  onNavigate,
  onJumpToDay,
  onUpdateMainQuest,
  onUpdateDailyQuests,
  onUpdatePersistentQuests,
  onNotify,
}) => {
  const today = todayIso();
  const balance = useMemo(() => computeWalletBalance(archive.wallet), [archive.wallet]);
  const todayActivity = archive.activityLogs.find((l) => l.date === today);
  const unlockedBadges = system.badges.filter((b) => b.unlocked);
  const academicPct = system.academicCompletion.totalChapters
    ? Math.round((system.academicCompletion.completedChapters / system.academicCompletion.totalChapters) * 100)
    : 0;
  const badgePct = system.badges.length ? Math.round((unlockedBadges.length / system.badges.length) * 100) : 0;
  const walkSeries = useMemo(() => {
    const out: number[] = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      out.push(archive.activityLogs.find((l) => l.date === iso)?.walkingKm ?? 0);
    }
    return out;
  }, [archive.activityLogs]);

  const monthKey = today.slice(0, 7);
  const monthExpenses = archive.wallet.transactions
    .filter((t) => t.type === 'expense' && t.date.startsWith(monthKey))
    .reduce((sum, t) => sum + t.amount, 0);
  const budgetLeft = Math.max(0, archive.wallet.monthlyBudget - monthExpenses);
  const daysLeft = Math.max(1, new Date(Number(today.slice(0,4)), Number(today.slice(5,7)), 0).getDate() - Number(today.slice(8,10)) + 1);
  const dailySafeSpend = Math.max(0, Math.min(archive.wallet.monthlyBudget > 0 ? budgetLeft / daysLeft : balance / daysLeft, balance / daysLeft));
  const latestEntry = archive.dailyEntries.find((entry) => entry.date === today && entry.photoUrl);
  const todayQuests = archive.dailyQuests.filter((q) => q.status !== 'completed');
  const purchaseGoals = archive.plan?.settings.rewards ?? [];
  const completedToday = archive.dailyQuests.filter((q) => q.status === 'completed').length;

  return (
    <div className="home-dashboard">
      <section className="home-welcome">
        <div className="home-welcome-copy">
          <p className="home-eyebrow">{formatDisplayDate(today)} <span>·</span> YOUR PERSONAL SPACE</p>
          <h1>{greeting}, {archive.profile.name || 'Amr'}.</h1>
          <p>Make today count. Keep your priorities clear and your money intentional.</p>
          <div className="home-actions">
            <button type="button" className="home-primary-action" onClick={() => onNavigate('plan')}><CheckCircle2 size={16}/> Open today's plan</button>
            <button type="button" className="home-secondary-action" onClick={() => onJumpToDay(today)}><Edit3 size={15}/> Add today's memory</button>
          </div>
        </div>
        <div className="home-welcome-aside">
          <div className="home-date-tile"><span>{new Date(`${today}T12:00:00`).toLocaleDateString(undefined,{weekday:'short'}).toUpperCase()}</span><strong>{today.slice(8,10)}</strong><small>{new Date(`${today}T12:00:00`).toLocaleDateString(undefined,{month:'long',year:'numeric'})}</small></div>
          <div className="home-streak-tile"><Flame size={18}/><div><b>{system.activeStreakDays} days</b><span>Consistency streak</span></div></div>
        </div>
      </section>

      <section className="home-stat-grid">
        <button type="button" className="home-stat-card home-money-card" onClick={() => onNavigate('wallet')}>
          <span className="home-stat-icon"><Wallet size={18}/></span><span className="home-stat-label">AVAILABLE BALANCE</span>
          <strong>¥{balance.toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:2})}</strong>
          <span className="home-stat-foot">Open wallet <ArrowRight size={13}/></span>
        </button>
        <button type="button" className="home-stat-card" onClick={() => onNavigate('wallet')}>
          <span className="home-stat-icon"><PiggyBankIcon/></span><span className="home-stat-label">SAFE DAILY SPEND</span>
          <strong>¥{dailySafeSpend.toFixed(0)}</strong><span className="home-stat-foot">Based on remaining budget</span>
        </button>
        <button type="button" className="home-stat-card" onClick={() => onNavigate('learning')}>
          <span className="home-stat-icon"><BookOpen size={18}/></span><span className="home-stat-label">CHAPTERS COMPLETED</span>
          <strong>{system.academicCompletion.completedChapters}<small> / {system.academicCompletion.totalChapters}</small></strong>
          <span className="home-stat-foot">Study progress <ArrowRight size={13}/></span>
        </button>
        <button type="button" className="home-stat-card" onClick={() => onNavigate('activity')}>
          <span className="home-stat-icon"><Activity size={18}/></span><span className="home-stat-label">ACTIVE DAYS THIS WEEK</span>
          <strong>{system.workoutDaysThisWeek}<small> / 7</small></strong><span className="home-stat-foot">Movement & exercise <ArrowRight size={13}/></span>
        </button>
      </section>

      <section className="home-main-grid">
        <div className="home-panel home-budget-panel">
          <div className="home-panel-heading"><div><span className="home-eyebrow">MONEY OVERVIEW</span><h2>Your spending room</h2></div><button type="button" onClick={() => onNavigate('wallet')}>Wallet <ArrowRight size={14}/></button></div>
          <div className="home-budget-amount"><strong>¥{budgetLeft.toFixed(0)}</strong><span>left in this month's budget</span></div>
          <div className="home-budget-track"><i style={{width:`${archive.wallet.monthlyBudget > 0 ? Math.min(100,monthExpenses/archive.wallet.monthlyBudget*100) : 0}%`}}/></div>
          <div className="home-budget-legend"><span><i className="spent"/> Spent ¥{monthExpenses.toFixed(0)}</span><span><i className="remaining"/> Budget ¥{archive.wallet.monthlyBudget.toFixed(0)}</span></div>
          <div className="home-daily-rule"><div><b>¥{dailySafeSpend.toFixed(0)}</b><span>Suggested daily limit</span></div><p>Calculated from your remaining monthly budget and available balance.</p></div>
        </div>
        <div className="home-panel home-tasks-panel">
          <div className="home-panel-heading"><div><span className="home-eyebrow">TODAY</span><h2>Keep it focused</h2></div><button type="button" onClick={() => onNavigate('plan')}>Full plan <ArrowRight size={14}/></button></div>
          <div className="home-task-progress"><strong>{completedToday}</strong><span>of {archive.dailyQuests.length} daily tasks completed</span></div>
          <div className="home-task-track"><i style={{width:`${archive.dailyQuests.length ? completedToday/archive.dailyQuests.length*100 : 0}%`}}/></div>
          <div className="home-task-list">
            {todayQuests.slice(0,3).map((quest) => <div key={quest.id}><span className="home-task-dot"/><span>{quest.title}</span></div>)}
            {todayQuests.length===0 && <p className="home-empty-note">All your daily tasks are complete. Nice work.</p>}
          </div>
          <button type="button" className="home-wide-link" onClick={() => onNavigate('plan')}>View and update tasks <ArrowRight size={14}/></button>
        </div>
      </section>

      {purchaseGoals.length > 0 && (
        <section className="home-purchase-section">
          <div className="home-panel-heading"><div><span className="home-eyebrow">SAVING FOR WHAT MATTERS</span><h2>Your purchase goals</h2></div><button type="button" onClick={() => onNavigate('plan')}>Manage goals <ArrowRight size={14}/></button></div>
          <div className="home-purchase-grid">
            {purchaseGoals.slice(0,3).map((goal) => {
              const saved = Math.max(0,goal.savedAmount ?? 0);
              const pct = goal.cost > 0 ? Math.min(100,saved/goal.cost*100) : 0;
              return <button type="button" key={goal.id} className="home-purchase-card" onClick={() => onNavigate('plan')}>
                <div className="home-purchase-art"><Wallet size={20}/></div>
                <div className="home-purchase-info"><strong>{goal.name}</strong><span>¥{saved.toFixed(0)} saved of ¥{goal.cost.toFixed(0)}</span><div className="home-feature-track"><i style={{width:`${pct}%`}}/></div></div>
                <b>{Math.round(pct)}%</b>
              </button>;
            })}
          </div>
        </section>
      )}

      <section className="home-bottom-grid">
        <button type="button" className="home-feature-card home-study-feature" onClick={() => onNavigate('learning')}>
          <div className="home-feature-top"><span className="home-eyebrow">LEARNING</span><BookOpen size={19}/></div>
          <h2>Build your knowledge.</h2>
          <p>{system.academicCompletion.totalChapters ? `${academicPct}% of tracked chapters completed` : 'Add your subjects and chapters to start tracking.'}</p>
          <div className="home-feature-track"><i style={{width:`${academicPct}%`}}/></div>
          <span className="home-feature-link">Open study tracker <ArrowRight size={14}/></span>
        </button>
        <button type="button" className="home-feature-card home-life-feature" onClick={() => onNavigate('activity')}>
          <div className="home-feature-top"><span className="home-eyebrow">HEALTH & MOVEMENT</span><Activity size={19}/></div>
          <h2>Small steps add up.</h2>
          <p>{todayActivity ? `${todayActivity.walkingKm} km walked today` : 'Log a walk, workout or activity today.'}</p>
          <Sparkline values={walkSeries}/>
          <span className="home-feature-link">Open activity log <ArrowRight size={14}/></span>
        </button>
        <button type="button" className="home-feature-card home-memory-feature" onClick={() => onJumpToDay(today)}>
          <div className="home-feature-top"><span className="home-eyebrow">TODAY'S MEMORY</span><ImageIcon size={19}/></div>
          {latestEntry ? <><img className="home-memory-image" src={latestEntry.photoUrl} alt="Today's memory"/><h2>{latestEntry.title || 'A moment from today'}</h2></> : <><div className="home-memory-placeholder"><ImageIcon size={30}/><span>One photo. One moment. One day.</span></div><h2>Save a moment.</h2></>}
          <span className="home-feature-link">Open today's journal <ArrowRight size={14}/></span>
        </button>
      </section>

      <section className="home-footer-strip">
        <div><span className="home-eyebrow">YOUR PERSONAL PROGRESS</span><strong>{system.totalXp.toLocaleString()} points recorded</strong><span>Based on completed activities and study sessions.</span></div>
        <button type="button" onClick={() => onNavigate('weeks')}>Review your week <ArrowRight size={14}/></button>
      </section>

      <WeatherStrip />

      <OverviewPlanPanel
        planHistory={archive.planHistory ?? {}}
        balance={computeWalletBalance(archive.wallet)}
        onOpen={() => onNavigate('today')}
      />

      {/* Life Activity Calendar Heatmap */}
      <CalendarHeatmap
        dailyEntries={archive.dailyEntries}
        activityLogs={archive.activityLogs}
        studySessions={archive.studySessions}
        memories={archive.memories}
        onSelectDate={onJumpToDay}
      />
    </div>
  );
};

/* ============================================================================
   2. TODAY / DAILY JOURNAL VIEW
============================================================================ */
interface TodayViewProps {
  entries: DailyEntry[];
  selectedDate: string;
  onSelectDate: (iso: string) => void;
  onSaveEntry: (entry: DailyEntry) => void;
  onDeleteEntry: (id: string) => void;
  onNotify: (text: string, type?: 'info' | 'success' | 'error') => void;
}

const TodayView: FC<TodayViewProps> = ({
  entries,
  selectedDate,
  onSelectDate,
  onSaveEntry,
  onDeleteEntry,
  onNotify,
}) => {
  const existing = useMemo(() => entries.find((e) => e.date === selectedDate), [entries, selectedDate]);

  const [title, setTitle] = useState('');
  const [happened, setHappened] = useState('');
  const [activitiesRaw, setActivitiesRaw] = useState('');
  const [reflections, setReflections] = useState('');
  const [studied, setStudied] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoCaption, setPhotoCaption] = useState('');
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTitle(existing?.title ?? '');
    setHappened(existing?.happened ?? '');
    setActivitiesRaw(existing?.activities.join('\n') ?? '');
    setReflections(existing?.reflections ?? '');
    setStudied(existing?.studied ?? '');
    setTagsRaw(existing?.tags.join(', ') ?? '');
    setPhotoUrl(existing?.photoUrl ?? '');
    setPhotoCaption(existing?.photoCaption ?? '');
    setError('');
  }, [existing, selectedDate]);

  const handlePhotoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl, originalKb, compressedKb } = await compressImageFile(file);
      setPhotoUrl(dataUrl);
      onNotify(`Photo compressed (${originalKb}KB → ${compressedKb}KB)`, 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to process image', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedDate) {
      setError('Please select a date.');
      return;
    }
    if (!happened.trim() && !reflections.trim() && !studied.trim()) {
      setError('Write at least one real note in What Happened, Reflections, or Studied.');
      return;
    }
    setError('');
    onSaveEntry({
      id: existing?.id ?? makeId('day'),
      date: selectedDate,
      title: title.trim() || formatDisplayDate(selectedDate),
      happened: happened.trim(),
      activities: parseLineList(activitiesRaw),
      reflections: reflections.trim(),
      studied: studied.trim(),
      tags: parseCommaList(tagsRaw),
      photoUrl: photoUrl.trim() || undefined,
      photoCaption: photoCaption.trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
  };

  const sortedEntries = useMemo(() => [...entries].sort((a, b) => b.date.localeCompare(a.date)), [entries]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono-code uppercase tracking-widest" style={{ color: 'var(--accent)' }}>
            Daily Journal · +35 XP Entry · +15 XP Reflection
          </p>
          <h2 className="font-display text-3xl font-semibold mt-1">{formatDisplayDate(selectedDate)}</h2>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => e.target.value && onSelectDate(e.target.value)}
            className="input-field w-auto font-mono-code text-xs"
          />
          <button type="button" onClick={() => onSelectDate(todayIso())} className="btn-ghost text-xs">
            Today
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form onSubmit={handleSubmit} className="lg:col-span-2 surface-card rounded-2xl p-6 space-y-5">
          {error && (
            <div className="text-xs px-3.5 py-2.5 rounded-xl border" style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}>
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <label className="text-xs font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>Day Headline</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="A concise title for today..." className="input-field" />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>Optional Photograph (Your Own)</label>
            {photoUrl && (
              <div className="relative rounded-xl overflow-hidden border max-h-72" style={{ borderColor: 'var(--border-subtle)' }}>
                <img src={photoUrl} alt="Journal" className="w-full max-h-72 object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    setPhotoUrl('');
                    setPhotoCaption('');
                  }}
                  className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/70 text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-2">
              <button type="button" onClick={() => fileInputRef.current?.click()} className="btn-ghost shrink-0">
                <Upload className="w-4 h-4" /> Upload Photo
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              {photoUrl && (
                <input
                  value={photoCaption}
                  onChange={(e) => setPhotoCaption(e.target.value)}
                  placeholder="Optional caption..."
                  className="input-field text-xs flex-1"
                />
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>What happened today</label>
            <textarea rows={4} value={happened} onChange={(e) => setHappened(e.target.value)} placeholder="Document your real day..." className="input-field resize-y" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>Activities (one per line)</label>
              <textarea rows={3} value={activitiesRaw} onChange={(e) => setActivitiesRaw(e.target.value)} placeholder={`Java Ch. 2\nWalked 2.5 km\nPush-ups 2×20`} className="input-field resize-y" />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>What I studied / learned</label>
              <textarea rows={3} value={studied} onChange={(e) => setStudied(e.target.value)} placeholder="Key concepts or takeaways..." className="input-field resize-y" />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>Thoughts & Reflections</label>
            <textarea rows={3} value={reflections} onChange={(e) => setReflections(e.target.value)} placeholder="Honest reflections..." className="input-field resize-y" />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-mono-code uppercase" style={{ color: 'var(--text-muted)' }}>Tags (comma separated)</label>
            <input value={tagsRaw} onChange={(e) => setTagsRaw(e.target.value)} placeholder="study, workout, reflection" className="input-field" />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button type="submit" className="btn-primary">
              <Check className="w-4 h-4" />
              {existing ? 'Update Entry' : 'Save Entry'}
            </button>
            {existing && (
              <button type="button" onClick={() => onDeleteEntry(existing.id)} className="btn-ghost text-xs" style={{ color: 'var(--danger)' }}>
                <Trash2 className="w-3.5 h-3.5" /> Delete Entry
              </button>
            )}
          </div>
        </form>

        <div className="surface-card rounded-2xl p-5 space-y-3 h-fit">
          <h3 className="font-display text-lg font-semibold">Saved Days ({sortedEntries.length})</h3>
          {sortedEntries.length === 0 ? (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>No journal entries written yet.</p>
          ) : (
            <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
              {sortedEntries.map((entry) => {
                const active = entry.date === selectedDate;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onSelectDate(entry.date)}
                    className="w-full text-left p-3 rounded-xl border transition"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                      borderColor: active ? 'var(--border-strong)' : 'var(--border-subtle)',
                    }}
                  >
                    <span className="text-xs font-mono-code" style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}>
                      {entry.date}
                    </span>
                    <p className="text-sm font-medium truncate mt-0.5">{entry.title}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   3. MEMORIES VIEW (Real User Photos Only — Zero Stock Placeholders)
============================================================================ */
interface MemoriesViewProps {
  memories: MemoryItem[];
  onUpdateMemories: (memories: MemoryItem[]) => void;
  onNotify: (text: string, type?: 'info' | 'success' | 'error') => void;
}

const MemoriesView: FC<MemoriesViewProps> = ({ memories, onUpdateMemories, onNotify }) => {
  const [adding, setAdding] = useState(false);
  const [tagFilter, setTagFilter] = useState('All');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayIso());
  const [location, setLocation] = useState('');
  const [description, setDescription] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    memories.forEach((m) => m.tags.forEach((t) => set.add(t)));
    return ['All', ...Array.from(set)];
  }, [memories]);

  const filtered = useMemo(() => {
    const base = [...memories].sort((a, b) => b.date.localeCompare(a.date));
    return tagFilter === 'All' ? base : base.filter((m) => m.tags.includes(tagFilter));
  }, [memories, tagFilter]);

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl, originalKb, compressedKb } = await compressImageFile(file);
      setPhotoUrl(dataUrl);
      onNotify(`Image compressed (${originalKb}KB → ${compressedKb}KB)`, 'success');
    } catch {
      onNotify('Failed to process image.', 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !photoUrl.trim()) {
      onNotify('A memory needs both a title and a photograph.', 'error');
      return;
    }
    const created: MemoryItem = {
      id: makeId('mem'),
      title: title.trim(),
      date,
      location: location.trim(),
      description: description.trim(),
      photoUrl: photoUrl.trim(),
      tags: parseCommaList(tagsRaw),
      updatedAt: new Date().toISOString(),
    };
    onUpdateMemories([created, ...memories]);
    setTitle('');
    setLocation('');
    setDescription('');
    setPhotoUrl('');
    setTagsRaw('');
    setAdding(false);
    onNotify('Memory archived (+25 XP).', 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono-code uppercase tracking-widest" style={{ color: 'var(--accent)' }}>
            Personal Visual Archive
          </p>
          <h2 className="font-display text-3xl font-semibold mt-1">Memories</h2>
        </div>
        <button type="button" onClick={() => setAdding((v) => !v)} className="btn-primary">
          <Plus className="w-4 h-4" /> Add Memory
        </button>
      </div>

      {adding && (
        <form onSubmit={handleAdd} className="surface-card rounded-2xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Memory title" className="input-field" required />
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="input-field font-mono-code text-xs" />
            <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Location (optional)" className="input-field" />
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <button type="button" onClick={() => fileRef.current?.click()} className="btn-ghost shrink-0">
              <Upload className="w-4 h-4" /> Upload Photograph
            </button>
            <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} className="hidden" />
            <input
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="Or paste image URL..."
              className="input-field flex-1"
              required
            />
          </div>
          {photoUrl && (
            <img src={photoUrl} alt="Preview" className="max-h-56 rounded-xl object-cover border" style={{ borderColor: 'var(--border-subtle)' }} />
          )}
          <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Why is this moment worth remembering?" className="input-field" />
          <input value={tagsRaw} onChange={(e) => setTagsRaw(e.target.value)} placeholder="Tags (comma separated)" className="input-field" />
          <div className="flex gap-2">
            <button type="submit" className="btn-primary">Save Memory</button>
            <button type="button" onClick={() => setAdding(false)} className="btn-ghost">Cancel</button>
          </div>
        </form>
      )}

      {allTags.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {allTags.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTagFilter(t)}
              className="px-3 py-1 rounded-full text-xs font-mono-code border"
              style={{
                backgroundColor: tagFilter === t ? 'var(--accent-soft)' : 'var(--bg-surface)',
                borderColor: tagFilter === t ? 'var(--border-strong)' : 'var(--border-subtle)',
                color: tagFilter === t ? 'var(--accent)' : 'var(--text-secondary)',
              }}
            >
              {t === 'All' ? 'All' : `#${t}`}
            </button>
          ))}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center space-y-2">
          <ImageIcon className="w-7 h-7 mx-auto" style={{ color: 'var(--accent)' }} />
          <p className="text-sm font-medium">No personal memories uploaded yet.</p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Placeholder stock photos have been removed. Upload your own photographs to build an authentic visual archive.
          </p>
        </div>
      ) : (
        <div className="masonry-grid">
          {filtered.map((mem, idx) => (
            <article key={mem.id} className="masonry-item surface-card surface-card-hover rounded-2xl overflow-hidden group">
              <div className="relative overflow-hidden cursor-pointer" onClick={() => setLightboxIdx(idx)}>
                <img src={mem.photoUrl} alt={mem.title} className="w-full h-auto object-cover transition-transform duration-500 group-hover:scale-105" />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateMemories(memories.filter((x) => x.id !== mem.id));
                    onNotify('Memory removed.', 'info');
                  }}
                  title="Delete memory"
                  className="absolute top-2.5 right-2.5 p-2 rounded-full bg-black/65 text-white hover:bg-red-600/85"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="p-4 space-y-1.5">
                <h3 className="font-display text-lg font-semibold">{mem.title}</h3>
                <div className="flex flex-wrap gap-2.5 text-[11px] font-mono-code" style={{ color: 'var(--text-muted)' }}>
                  <span>{formatDisplayDate(mem.date)}</span>
                  {mem.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> {mem.location}
                    </span>
                  )}
                </div>
                {mem.description && (
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    {mem.description}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {lightboxIdx !== null && (
        <Lightbox
          memories={filtered}
          currentIndex={lightboxIdx}
          onClose={() => setLightboxIdx(null)}
          onNavigate={setLightboxIdx}
        />
      )}
    </div>
  );
};

/* ============================================================================
   4. WEEKLY REVIEWS VIEW
============================================================================ */
interface WeeksViewProps {
  weeks: WeeklyReflection[];
  onUpdateWeeks: (weeks: WeeklyReflection[]) => void;
  onNotify: (text: string, type?: 'info' | 'success' | 'error') => void;
}

const WeeksView: FC<WeeksViewProps> = ({ weeks, onUpdateWeeks, onNotify }) => {
  const [creating, setCreating] = useState(false);
  const [weekLabel, setWeekLabel] = useState('');
  const [startDate, setStartDate] = useState(todayIso());
  const [endDate, setEndDate] = useState(todayIso());
  const [happened, setHappened] = useState('');
  const [learned, setLearned] = useState('');
  const [accomplished, setAccomplished] = useState('');
  const [struggled, setStruggled] = useState('');
  const [memorable, setMemorable] = useState('');
  const [lessons, setLessons] = useState('');

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!weekLabel.trim() || !happened.trim()) {
      onNotify('Provide a week title and summary.', 'error');
      return;
    }
    const item: WeeklyReflection = {
      id: makeId('week'),
      weekLabel: weekLabel.trim(),
      startDate,
      endDate,
      happened: happened.trim(),
      learned: learned.trim(),
      accomplished: accomplished.trim(),
      struggled: struggled.trim(),
      memorable: memorable.trim(),
      lessons: lessons.trim(),
      updatedAt: new Date().toISOString(),
    };
    onUpdateWeeks([item, ...weeks]);
    setWeekLabel('');
    setHappened('');
    setLearned('');
    setAccomplished('');
    setStruggled('');
    setMemorable('');
    setLessons('');
    setCreating(false);
    onNotify('Weekly review archived (+100 XP, +WIS).', 'success');
  };

  const sorted = useMemo(() => [...weeks].sort((a, b) => b.endDate.localeCompare(a.endDate)), [weeks]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono-code uppercase tracking-widest" style={{ color: 'var(--accent)' }}>
            Weekly Reflection Archive · +100 XP
          </p>
          <h2 className="font-display text-3xl font-semibold mt-1">Weekly Reviews</h2>
        </div>
        <button type="button" onClick={() => setCreating((v) => !v)} className="btn-primary">
          <Plus className="w-4 h-4" /> New Weekly Review
        </button>
      </div>

      {creating && (
        <form onSubmit={handleCreate} className="surface-card rounded-2xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input value={weekLabel} onChange={(e) => setWeekLabel(e.target.value)} placeholder="Week title" className="input-field" required />
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="input-field font-mono-code text-xs" />
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="input-field font-mono-code text-xs" />
          </div>
          <textarea rows={2} value={happened} onChange={(e) => setHappened(e.target.value)} placeholder="What happened this week?" className="input-field" required />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <textarea rows={2} value={learned} onChange={(e) => setLearned(e.target.value)} placeholder="What did I learn?" className="input-field" />
            <textarea rows={2} value={accomplished} onChange={(e) => setAccomplished(e.target.value)} placeholder="What did I accomplish?" className="input-field" />
            <textarea rows={2} value={struggled} onChange={(e) => setStruggled(e.target.value)} placeholder="What did I struggle with?" className="input-field" />
            <textarea rows={2} value={memorable} onChange={(e) => setMemorable(e.target.value)} placeholder="Memorable moments" className="input-field" />
          </div>
          <textarea rows={2} value={lessons} onChange={(e) => setLessons(e.target.value)} placeholder="Key lesson to carry forward..." className="input-field" />
          <div className="flex gap-2">
            <button type="submit" className="btn-primary">Save Review</button>
            <button type="button" onClick={() => setCreating(false)} className="btn-ghost">Cancel</button>
          </div>
        </form>
      )}

      {sorted.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          No weekly reviews written yet.
        </div>
      ) : (
        <div className="space-y-5 border-l pl-5 ml-2" style={{ borderColor: 'var(--border-subtle)' }}>
          {sorted.map((w) => (
            <article key={w.id} className="surface-card rounded-2xl p-6 space-y-4 relative">
              <span className="w-3 h-3 rounded-full absolute -left-[27px] top-7 border-2" style={{ backgroundColor: 'var(--accent)', borderColor: 'var(--bg-app)' }} />
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-mono-code" style={{ color: 'var(--accent)' }}>{w.startDate} → {w.endDate}</p>
                  <h3 className="font-display text-2xl font-semibold mt-0.5">{w.weekLabel}</h3>
                </div>
                <button type="button" onClick={() => onUpdateWeeks(weeks.filter((x) => x.id !== w.id))} className="p-1.5 rounded-lg hover:bg-white/5" style={{ color: 'var(--text-muted)' }}>
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{w.happened}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {[
                  { label: 'Learned', val: w.learned },
                  { label: 'Accomplished', val: w.accomplished },
                  { label: 'Struggled With', val: w.struggled },
                  { label: 'Memorable Moments', val: w.memorable },
                ]
                  .filter((f) => f.val)
                  .map((field) => (
                    <div key={field.label} className="p-3.5 rounded-xl border space-y-1" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
                      <p className="font-mono-code uppercase text-[10px]" style={{ color: 'var(--text-muted)' }}>{field.label}</p>
                      <p style={{ color: 'var(--text-secondary)' }}>{field.val}</p>
                    </div>
                  ))}
              </div>
              {w.lessons && (
                <div className="p-3.5 rounded-xl border-l-2 text-xs" style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent)' }}>
                  <span className="font-mono-code uppercase text-[10px] block mb-1" style={{ color: 'var(--accent)' }}>Lesson Carried Forward</span>
                  {w.lessons}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   5. PERSONAL PROFILE (WHO AM I?) VIEW
============================================================================ */
interface WhoAmIViewProps {
  profile: ArchiveData['profile'];
  onSaveProfile: (profile: ArchiveData['profile']) => void;
  onNotify: (text: string, type?: 'info' | 'success' | 'error') => void;
}

const WhoAmIView: FC<WhoAmIViewProps> = ({ profile, onSaveProfile, onNotify }) => {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(profile.name);
  const [headline, setHeadline] = useState(profile.headline);
  const [about, setAbout] = useState(profile.about);
  const [photoUrl, setPhotoUrl] = useState(profile.photoUrl);
  const [interests, setInterests] = useState(profile.interests.join(', '));
  const [values, setValues] = useState(profile.values.join(', '));
  const [ambitions, setAmbitions] = useState(profile.ambitions.join('\n'));
  const [enjoyments, setEnjoyments] = useState(profile.enjoyments.join(', '));
  const [descriptions, setDescriptions] = useState(profile.descriptions);

  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalCat, setNewGoalCat] = useState('Personal');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setName(profile.name);
    setHeadline(profile.headline);
    setAbout(profile.about);
    setPhotoUrl(profile.photoUrl);
    setInterests(profile.interests.join(', '));
    setValues(profile.values.join(', '));
    setAmbitions(profile.ambitions.join('\n'));
    setEnjoyments(profile.enjoyments.join(', '));
    setDescriptions(profile.descriptions);
  }, [profile]);

  const handleAvatarUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const { dataUrl } = await compressImageFile(file, 640, 0.85);
      setPhotoUrl(dataUrl);
      onNotify('Profile photo compressed.', 'success');
    } catch {
      onNotify('Could not read image.', 'error');
    }
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSaveProfile({
      ...profile,
      name: name.trim(),
      headline: headline.trim(),
      about: about.trim(),
      photoUrl: photoUrl.trim(),
      interests: parseCommaList(interests),
      values: parseCommaList(values),
      ambitions: parseLineList(ambitions),
      enjoyments: parseCommaList(enjoyments),
      descriptions: descriptions.trim(),
    });
    setEditing(false);
  };

  const addGoal = (e: FormEvent) => {
    e.preventDefault();
    if (!newGoalTitle.trim()) return;
    onSaveProfile({
      ...profile,
      goals: [
        { id: makeId('goal'), title: newGoalTitle.trim(), category: newGoalCat.trim() || 'Personal', achieved: false },
        ...profile.goals,
      ],
    });
    setNewGoalTitle('');
  };

  const toggleGoal = (id: string) => {
    onSaveProfile({
      ...profile,
      goals: profile.goals.map((g) =>
        g.id === id ? { ...g, achieved: !g.achieved, achievedDate: !g.achieved ? todayIso() : undefined } : g,
      ),
    });
  };

  const deleteGoal = (id: string) => {
    onSaveProfile({ ...profile, goals: profile.goals.filter((g) => g.id !== id) });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono-code uppercase tracking-widest" style={{ color: 'var(--accent)' }}>Personal Identity</p>
          <h2 className="font-display text-3xl font-semibold mt-1">Personal Profile</h2>
        </div>
        <button type="button" onClick={() => setEditing((v) => !v)} className={editing ? 'btn-ghost' : 'btn-primary'}>
          <Edit3 className="w-4 h-4" />
          {editing ? 'Cancel' : 'Edit Profile'}
        </button>
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="surface-card rounded-2xl p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="input-field" required />
            <div className="flex gap-2">
              <button type="button" onClick={() => fileRef.current?.click()} className="btn-ghost shrink-0">
                <Upload className="w-4 h-4" /> Upload Avatar
              </button>
              <input ref={fileRef} type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
              {photoUrl && (
                <button type="button" onClick={() => setPhotoUrl('')} className="btn-ghost text-xs">Remove</button>
              )}
            </div>
          </div>
          <input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Headline" className="input-field" />
          <textarea rows={3} value={about} onChange={(e) => setAbout(e.target.value)} placeholder="About me" className="input-field" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input value={interests} onChange={(e) => setInterests(e.target.value)} placeholder="Interests (comma separated)" className="input-field" />
            <input value={values} onChange={(e) => setValues(e.target.value)} placeholder="Values (comma separated)" className="input-field" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <textarea rows={3} value={ambitions} onChange={(e) => setAmbitions(e.target.value)} placeholder="Ambitions (one per line)" className="input-field" />
            <textarea rows={3} value={enjoyments} onChange={(e) => setEnjoyments(e.target.value)} placeholder="Things I enjoy (comma separated)" className="input-field" />
          </div>
          <textarea rows={2} value={descriptions} onChange={(e) => setDescriptions(e.target.value)} placeholder="Personal notes" className="input-field" />
          <button type="submit" className="btn-primary"><Check className="w-4 h-4" /> Save Profile</button>
        </form>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="surface-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-4">
              {profile.photoUrl ? (
                <img src={profile.photoUrl} alt={profile.name} className="w-16 h-16 rounded-2xl object-cover border" style={{ borderColor: 'var(--border-subtle)' }} />
              ) : (
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center font-display text-5xl leading-none font-extrabold" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
                  {(profile.name || 'P').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div>
                <h3 className="font-display text-2xl font-semibold">{profile.name}</h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>{profile.headline}</p>
              </div>
            </div>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{profile.about}</p>
          </div>

          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { title: 'Interests', items: profile.interests },
              { title: 'Values', items: profile.values },
              { title: 'Ambitions', items: profile.ambitions },
              { title: 'Things I Enjoy', items: profile.enjoyments },
            ].map((block) => (
              <div key={block.title} className="surface-card rounded-2xl p-5 space-y-3">
                <h4 className="font-display text-lg font-semibold">{block.title}</h4>
                {block.items.length === 0 ? (
                  <p className="text-xs" style={{ color: 'var(--text-muted)' }}>None added yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {block.items.map((item, i) => (
                      <span key={i} className="text-xs px-2.5 py-1 rounded-lg border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                        {item}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Long-Term Goals */}
      <section className="surface-card rounded-2xl p-6 space-y-4">
        <h3 className="font-display text-xl font-semibold">Long-Term Goals (+200 XP on achievement)</h3>
        <form onSubmit={addGoal} className="flex flex-col sm:flex-row gap-2">
          <input value={newGoalTitle} onChange={(e) => setNewGoalTitle(e.target.value)} placeholder="Add a real goal..." className="input-field flex-1" />
          <input value={newGoalCat} onChange={(e) => setNewGoalCat(e.target.value)} placeholder="Category" className="input-field sm:w-40" />
          <button type="submit" className="btn-primary shrink-0"><Plus className="w-4 h-4" /> Add Goal</button>
        </form>
        <div className="space-y-2">
          {profile.goals.map((g) => (
            <div key={g.id} className="flex items-center justify-between gap-3 p-3.5 rounded-xl border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
              <button type="button" onClick={() => toggleGoal(g.id)} className="flex items-center gap-3 text-left flex-1 min-w-0">
                {g.achieved ? (
                  <CheckCircle2 className="w-5 h-5 shrink-0" style={{ color: 'var(--accent)' }} />
                ) : (
                  <Circle className="w-5 h-5 shrink-0" style={{ color: 'var(--text-muted)' }} />
                )}
                <div className="min-w-0">
                  <p className={`text-sm font-medium ${g.achieved ? 'line-through opacity-70' : ''}`}>{g.title}</p>
                  <p className="text-[11px] font-mono-code" style={{ color: 'var(--text-muted)' }}>
                    {g.category}{g.achievedDate ? ` · Achieved ${formatDisplayDate(g.achievedDate)}` : ''}
                  </p>
                </div>
              </button>
              <button type="button" onClick={() => deleteGoal(g.id)} className="p-1.5 rounded-lg hover:bg-white/5" style={{ color: 'var(--text-muted)' }}>
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

/* ============================================================================
   6. EVOLUTION VIEW (Honest Chronological Record)
============================================================================ */
interface EvolutionViewProps {
  archive: ArchiveData;
  onJumpToDay: (iso: string) => void;
}

const EvolutionView: FC<EvolutionViewProps> = ({ archive, onJumpToDay }) => {
  const events = useMemo(() => {
    const list: Array<{
      id: string;
      date: string;
      kind: 'Goal Achieved' | 'Chapter Completed' | 'Weekly Lesson' | 'Reflection';
      title: string;
      detail: string;
      jumpDate?: string;
    }> = [];

    archive.profile.goals
      .filter((g) => g.achieved)
      .forEach((g) => {
        list.push({
          id: `g_${g.id}`,
          date: g.achievedDate ?? todayIso(),
          kind: 'Goal Achieved',
          title: g.title,
          detail: `Category: ${g.category}`,
        });
      });

    archive.subjects.forEach((s) => {
      s.chapters
        .filter((c) => c.status === 'completed')
        .forEach((c) => {
          list.push({
            id: `ch_${c.id}`,
            date: c.completedDate ?? c.updatedAt.slice(0, 10),
            kind: 'Chapter Completed',
            title: `${s.name}: ${c.title}`,
            detail: c.learnedSummary || c.notes || 'Completed chapter milestone.',
          });
        });
    });

    archive.weeks
      .filter((w) => w.lessons.trim())
      .forEach((w) => {
        list.push({
          id: `w_${w.id}`,
          date: w.endDate,
          kind: 'Weekly Lesson',
          title: w.weekLabel,
          detail: w.lessons,
        });
      });

    archive.dailyEntries
      .filter((d) => d.reflections.trim())
      .forEach((d) => {
        list.push({
          id: `d_${d.id}`,
          date: d.date,
          kind: 'Reflection',
          title: d.title,
          detail: d.reflections,
          jumpDate: d.date,
        });
      });

    return list.sort((a, b) => b.date.localeCompare(a.date));
  }, [archive]);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-mono-code uppercase tracking-widest" style={{ color: 'var(--accent)' }}>Longitudinal Record</p>
        <h2 className="font-display text-3xl font-semibold mt-1">Evolution</h2>
        <p className="text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          Built strictly from your real completed chapters, achieved goals, weekly lessons, and daily reflections.
        </p>
      </div>

      {events.length === 0 ? (
        <div className="surface-card rounded-2xl p-10 text-center space-y-2">
          <Sparkles className="w-6 h-6 mx-auto" style={{ color: 'var(--accent)' }} />
          <p className="text-sm font-medium">Your evolution record starts clean at Level 1.</p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Complete a chapter, achieve a goal, or log a reflection to watch your real timeline grow.
          </p>
        </div>
      ) : (
        <div className="space-y-4 border-l pl-5 ml-2" style={{ borderColor: 'var(--border-subtle)' }}>
          {events.map((ev) => (
            <div key={ev.id} className="surface-card rounded-2xl p-5 relative space-y-1.5">
              <span className="w-2.5 h-2.5 rounded-full absolute -left-[26px] top-6" style={{ backgroundColor: 'var(--accent)' }} />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10px] font-mono-code uppercase px-2 py-0.5 rounded-full" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
                  {ev.kind}
                </span>
                <span className="text-xs font-mono-code" style={{ color: 'var(--text-muted)' }}>{formatDisplayDate(ev.date)}</span>
              </div>
              <h3 className="font-display text-lg font-semibold">{ev.title}</h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{ev.detail}</p>
              {ev.jumpDate && (
                <button type="button" onClick={() => onJumpToDay(ev.jumpDate!)} className="text-xs font-mono-code pt-1 hover:underline" style={{ color: 'var(--accent)' }}>
                  Open full day →
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
