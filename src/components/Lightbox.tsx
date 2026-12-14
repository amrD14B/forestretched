import { useEffect, useRef, type FC, type TouchEvent } from 'react';
import { ChevronLeft, ChevronRight, MapPin, Calendar, X } from 'lucide-react';
import type { MemoryItem } from '../types';
import { formatDisplayDate } from '../utils/storage';

interface LightboxProps {
  memories: MemoryItem[];
  currentIndex: number;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
}

export const Lightbox: FC<LightboxProps> = ({
  memories,
  currentIndex,
  onClose,
  onNavigate,
}) => {
  const touchStartX = useRef<number | null>(null);
  const current = memories[currentIndex];

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && memories.length > 1) {
        onNavigate((currentIndex + 1) % memories.length);
      }
      if (e.key === 'ArrowLeft' && memories.length > 1) {
        onNavigate((currentIndex - 1 + memories.length) % memories.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [currentIndex, memories.length, onClose, onNavigate]);

  if (!current) return null;

  const handleTouchStart = (e: TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: TouchEvent) => {
    if (touchStartX.current === null || memories.length <= 1) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (delta > 50) {
      onNavigate((currentIndex - 1 + memories.length) % memories.length);
    } else if (delta < -50) {
      onNavigate((currentIndex + 1) % memories.length);
    }
    touchStartX.current = null;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4"
      onClick={onClose}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      <div
        className="relative w-full max-w-5xl flex flex-col lg:flex-row gap-5 items-center lg:items-stretch"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close lightbox"
          className="absolute -top-12 right-0 text-white/80 hover:text-white p-2 rounded-full bg-white/10 hover:bg-white/20 transition"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="relative flex-1 flex items-center justify-center bg-black/40 rounded-2xl overflow-hidden border border-white/10 min-h-[300px] max-h-[78vh] w-full">
          <img
            src={current.photoUrl}
            alt={current.title}
            className="max-h-[76vh] w-auto max-w-full object-contain select-none"
          />

          {memories.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => onNavigate((currentIndex - 1 + memories.length) % memories.length)}
                aria-label="Previous memory"
                className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/60 text-white hover:bg-black/85 border border-white/15 transition"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate((currentIndex + 1) % memories.length)}
                aria-label="Next memory"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/60 text-white hover:bg-black/85 border border-white/15 transition"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          <div className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-black/65 text-white/80 text-xs font-mono-code">
            {currentIndex + 1} / {memories.length}
          </div>
        </div>

        <div className="w-full lg:w-80 surface-card rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <h3 className="font-display text-xl font-semibold leading-snug">{current.title}</h3>
            <div className="flex flex-wrap gap-3 text-xs font-mono-code" style={{ color: 'var(--text-secondary)' }}>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                {formatDisplayDate(current.date)}
              </span>
              {current.location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  {current.location}
                </span>
              )}
            </div>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {current.description || 'No description added.'}
            </p>
            {current.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {current.tags.map((tag) => (
                  <span
                    key={tag}
                    className="text-[11px] font-mono-code px-2 py-0.5 rounded-md"
                    style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}
          </div>
          <p className="text-[11px] text-center font-mono-code pt-3 border-t" style={{ color: 'var(--text-muted)', borderColor: 'var(--border-subtle)' }}>
            Use ← / → keys or swipe to browse
          </p>
        </div>
      </div>
    </div>
  );
};
