import { useEffect, useMemo, useRef, useState, type FC } from 'react';
import { Search, X, Calendar, Image as ImageIcon, BookOpen, Clock, Wallet } from 'lucide-react';
import type { ArchiveData, NavSection } from '../types';
import { formatDisplayDate } from '../utils/storage';

interface SearchModalProps {
  open: boolean;
  archive: ArchiveData;
  onClose: () => void;
  onJumpToDay: (isoDate: string) => void;
  onNavigate: (section: NavSection) => void;
}

interface SearchHit {
  id: string;
  kind: 'Daily' | 'Chapter' | 'Memory' | 'Week' | 'Wallet';
  title: string;
  subtitle: string;
  action: () => void;
}

export const SearchModal: FC<SearchModalProps> = ({
  open,
  archive,
  onClose,
  onJumpToDay,
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const results = useMemo<SearchHit[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const hits: SearchHit[] = [];

    for (const d of archive.dailyEntries) {
      const hay = `${d.title} ${d.happened} ${d.reflections} ${d.studied} ${d.tags.join(' ')} ${d.date}`.toLowerCase();
      if (hay.includes(q)) {
        hits.push({
          id: d.id,
          kind: 'Daily',
          title: d.title || formatDisplayDate(d.date),
          subtitle: `${formatDisplayDate(d.date)} · ${d.happened.slice(0, 72)}`,
          action: () => {
            onJumpToDay(d.date);
            onClose();
          },
        });
      }
    }

    for (const subj of archive.subjects) {
      for (const ch of subj.chapters) {
        const hay = `${subj.name} ${ch.title} ${ch.notes} ${ch.learnedSummary}`.toLowerCase();
        if (hay.includes(q)) {
          hits.push({
            id: ch.id,
            kind: 'Chapter',
            title: ch.title,
            subtitle: `${subj.name} · ${ch.status.replace('_', ' ')}`,
            action: () => {
              onNavigate('learning');
              onClose();
            },
          });
        }
      }
    }

    for (const m of archive.memories) {
      const hay = `${m.title} ${m.location} ${m.description} ${m.tags.join(' ')} ${m.date}`.toLowerCase();
      if (hay.includes(q)) {
        hits.push({
          id: m.id,
          kind: 'Memory',
          title: m.title,
          subtitle: `${formatDisplayDate(m.date)}${m.location ? ` · ${m.location}` : ''}`,
          action: () => {
            onNavigate('memories');
            onClose();
          },
        });
      }
    }

    for (const tx of archive.wallet.transactions) {
      const hay = `${tx.category} ${tx.description} ${tx.date} ${tx.amount}`.toLowerCase();
      if (hay.includes(q)) {
        hits.push({
          id: tx.id,
          kind: 'Wallet',
          title: `${tx.type === 'income' ? '+' : '−'}¥${tx.amount.toFixed(2)} · ${tx.category}`,
          subtitle: `${tx.date} · ${tx.description || 'No note'}`,
          action: () => {
            onNavigate('wallet');
            onClose();
          },
        });
      }
    }

    for (const w of archive.weeks) {
      const hay = `${w.weekLabel} ${w.happened} ${w.learned} ${w.lessons}`.toLowerCase();
      if (hay.includes(q)) {
        hits.push({
          id: w.id,
          kind: 'Week',
          title: w.weekLabel,
          subtitle: `${w.startDate} → ${w.endDate}`,
          action: () => {
            onNavigate('weeks');
            onClose();
          },
        });
      }
    }

    return hits.slice(0, 18);
  }, [archive, query, onClose, onJumpToDay, onNavigate]);

  if (!open) return null;

  const iconFor = (kind: SearchHit['kind']) => {
    if (kind === 'Daily') return <Calendar className="w-4 h-4" />;
    if (kind === 'Chapter') return <BookOpen className="w-4 h-4" />;
    if (kind === 'Memory') return <ImageIcon className="w-4 h-4" />;
    if (kind === 'Wallet') return <Wallet className="w-4 h-4" />;
    return <Clock className="w-4 h-4" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 backdrop-blur-sm p-4 pt-[12vh]"
      onClick={onClose}
    >
      <div
        className="system-frame w-full max-w-xl rounded-2xl overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center gap-3 px-4 py-3.5 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search journal, chapters, memories, wallet, weekly reviews..."
            className="w-full bg-transparent text-sm outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          <button type="button" onClick={onClose} className="p-1 rounded-md hover:opacity-80" style={{ color: 'var(--text-muted)' }}>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2">
          {!query.trim() ? (
            <div className="py-10 text-center text-xs font-mono-code" style={{ color: 'var(--text-muted)' }}>
              Type to search across your entire personal system.
            </div>
          ) : results.length === 0 ? (
            <div className="py-10 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
              No matches found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="space-y-1">
              {results.map((hit) => (
                <button
                  key={`${hit.kind}-${hit.id}`}
                  type="button"
                  onClick={hit.action}
                  className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl transition hover:bg-white/5"
                >
                  <span className="p-2 rounded-lg shrink-0" style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}>
                    {iconFor(hit.kind)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium truncate">{hit.title}</span>
                      <span
                        className="text-[10px] font-mono-code uppercase px-1.5 py-0.5 rounded"
                        style={{ backgroundColor: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
                      >
                        {hit.kind}
                      </span>
                    </div>
                    <p className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                      {hit.subtitle}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
