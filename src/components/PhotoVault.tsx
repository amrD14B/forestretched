import { useEffect, useState, type ChangeEvent } from 'react';
import { AlertTriangle, Clock, ImagePlus, RotateCcw, Shield, Wallet } from 'lucide-react';
import type { ToastMessage } from '../types';
import { MIDNIGHT_WARNING_MINUTES, minutesUntilMidnight } from '../utils/penalty';
import {
  RECOVERY_DAYS,
  importPhotos,
  listPhotos,
  listRecovery,
  purgeExpiredRecovery,
  restorePhoto,
  type VaultPhoto,
} from '../utils/photoVault';
import './PhotoVault.css';

interface PhotoVaultProps {
  /** Planned tasks not cleared yet today; each one would move a photo at midnight. */
  pendingFailures: number;
  onNotify: (text: string, type?: ToastMessage['type']) => void;
}

const MAX_THUMBS = 24;
const DAY_MS = 86_400_000;

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Photo vault unavailable in this browser';
}

function formatCountdown(minutes: number): string {
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`;
}

export function PhotoVault({ pendingFailures, onNotify }: PhotoVaultProps) {
  const [photos, setPhotos] = useState<VaultPhoto[]>([]);
  const [recovery, setRecovery] = useState<VaultPhoto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [thumbs, setThumbs] = useState<{ id: string; url: string }[]>([]);
  const [minutesLeft, setMinutesLeft] = useState<number>(() => minutesUntilMidnight(new Date()));

  const refresh = async () => {
    try {
      const [p, r] = await Promise.all([listPhotos(), listRecovery()]);
      setPhotos(p);
      setRecovery(r);
      setError(null);
    } catch (e) {
      setError(errorText(e));
    }
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        await purgeExpiredRecovery();
      } catch {
        // Purge is best-effort; the list below will show any error.
      }
      if (alive) await refresh();
    })();
    const id = window.setInterval(() => setMinutesLeft(minutesUntilMidnight(new Date())), 30_000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  // Object URLs for thumbnails; revoked when the list changes or the component unmounts.
  useEffect(() => {
    const made = photos.slice(-MAX_THUMBS).map((p) => ({ id: p.id, url: URL.createObjectURL(p.blob) }));
    setThumbs(made);
    return () => made.forEach((m) => URL.revokeObjectURL(m.url));
  }, [photos]);

  const onFiles = async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length === 0) return;
    try {
      const count = await importPhotos(files);
      if (count === 0) {
        onNotify('No image files found to import.', 'info');
      } else {
        onNotify(`${count} photo(s) copied into the vault. Your originals are untouched.`, 'success');
      }
      await refresh();
    } catch (e) {
      onNotify(errorText(e), 'error');
    }
  };

  const onRestore = async (id: string) => {
    try {
      await restorePhoto(id);
      onNotify('Photo restored from recovery.', 'success');
      await refresh();
    } catch (e) {
      onNotify(errorText(e), 'error');
    }
  };

  const armed = pendingFailures > 0 && minutesLeft <= MIDNIGHT_WARNING_MINUTES;

  return (
    <section className="pv-root" aria-label="Photo vault">
      <header className="pv-head">
        <Shield size={18} aria-hidden="true" />
        <span className="pv-countdown"><Clock size={14} aria-hidden="true" /> {formatCountdown(minutesLeft)}</span>
      </header>

      <div className="pv-stats">
        <div><ImagePlus size={14} aria-hidden="true" /><strong>{photos.length}</strong></div>
        <div><RotateCcw size={14} aria-hidden="true" /><strong>{recovery.length}</strong></div>
        <div className={armed ? 'pv-risk' : ''}><AlertTriangle size={14} aria-hidden="true" /><strong>{pendingFailures}</strong></div>
      </div>

      {armed && (
        <p className="pv-warning" role="alert"><AlertTriangle size={16} aria-hidden="true" /> {pendingFailures}</p>
      )}

      {error && <p className="pv-error" role="status">{error}</p>}

      <label className="pv-add">
        <input type="file" accept="image/*" multiple onChange={onFiles} />
        <ImagePlus size={18} aria-hidden="true" />
      </label>

      {thumbs.length > 0 && (
        <ul className="pv-grid">
          {thumbs.map((t) => (
            <li key={t.id}>
              <img src={t.url} alt="Vault photo" loading="lazy" />
            </li>
          ))}
        </ul>
      )}

      {recovery.length > 0 && (
        <div className="pv-recovery">
          <p className="pv-recovery-title"><RotateCcw size={14} aria-hidden="true" /> {RECOVERY_DAYS}d</p>
          <ul>
            {recovery.map((p) => {
              const daysLeft = Math.max(
                0,
                Math.ceil(((p.deletedAt ?? 0) + RECOVERY_DAYS * DAY_MS - Date.now()) / DAY_MS),
              );
              return (
                <li key={p.id}>
                  <span>{daysLeft}d</span>
                  <button type="button" onClick={() => onRestore(p.id)} aria-label="Restore"><RotateCcw size={14} aria-hidden="true" /></button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
