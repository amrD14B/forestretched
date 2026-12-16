import { useCallback, useEffect, useRef, useState, type FC } from 'react';
import { ImagePlus, ShieldAlert, ShieldCheck } from 'lucide-react';
import type { ArchiveData, PlanState } from '../types';
import { getPlan } from '../utils/plan';
import { addPhotos, deletePhoto, getPhoto, listPhotos } from '../utils/photoVault';

type Updater = (fn: (a: ArchiveData) => ArchiveData) => void;

/* ==========================================================================
   VAULT TAB
   ========================================================================== */
interface PenaltyVaultProps {
  plan: PlanState;
  today: string;
  onUpdateArchive: Updater;
  onNotify: (text: string, type?: 'success' | 'info' | 'error') => void;
}

export const PenaltyVault: FC<PenaltyVaultProps> = ({ plan, today, onUpdateArchive, onNotify }) => {
  const [thumbs, setThumbs] = useState<Array<{ id: string; url: string }>>([]);
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [ack, setAck] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);

  const refresh = useCallback(async () => {
    try {
      const all = await listPhotos();
      urls.current.forEach((u) => URL.revokeObjectURL(u));
      const next = all.slice(0, 24).map((p) => ({ id: p.id, url: URL.createObjectURL(p.blob) }));
      urls.current = next.map((n) => n.url);
      setThumbs(next);
      setCount(all.length);
    } catch {
      onNotify('The photo vault could not be opened in this browser.', 'error');
    }
  }, [onNotify]);

  useEffect(() => {
    void refresh();
    return () => urls.current.forEach((u) => URL.revokeObjectURL(u));
  }, [refresh, plan.pendingDeletions.length]);

  const onFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      const n = await addPhotos(Array.from(files));
      onNotify(n > 0 ? `${n} photo${n === 1 ? '' : 's'} added to the vault.` : 'No image files were found.', n > 0 ? 'success' : 'info');
      await refresh();
    } catch {
      onNotify('Could not save those photos.', 'error');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const arm = () => {
    onUpdateArchive((a) => {
      const p = getPlan(a, today);
      return { ...a, plan: { ...p, penaltyArmed: true, penaltyArmedOn: today, disarmRequestedOn: undefined } };
    });
    setAck(false);
    onNotify('Penalty armed. The first judgement is tonight at midnight for tomorrow’s plan, so today is safe.', 'info');
  };

  const requestDisarm = () => {
    onUpdateArchive((a) => {
      const p = getPlan(a, today);
      return { ...a, plan: { ...p, disarmRequestedOn: today } };
    });
    onNotify('Disarm requested. It takes effect after tonight’s judgement.', 'info');
  };

  const cancelDisarm = () => {
    onUpdateArchive((a) => {
      const p = getPlan(a, today);
      return { ...a, plan: { ...p, disarmRequestedOn: undefined } };
    });
  };

  const s = plan.settings;
  const mustDo = s.penaltyScope === 'all' ? 'every task you tick by hand' : 'each study block';

  return (
    <div className="space-y-4">
      <div className="surface-card" data-armed={plan.penaltyArmed}>
        <div className="flex items-center gap-3 flex-wrap">
          {plan.penaltyArmed ? (
            <ShieldAlert className="w-6 h-6" style={{ color: 'var(--danger)' }} />
          ) : (
            <ShieldCheck className="w-6 h-6" style={{ color: 'var(--success)' }} />
          )}
          <div className="flex-1 min-w-0">
            <p className="font-display" style={{ fontSize: '1.5rem', fontWeight: 900, textTransform: 'uppercase' }}>
              {plan.penaltyArmed ? 'Penalty armed' : 'Penalty not armed'}
            </p>
            <p className="ticker">
              {count} photo{count === 1 ? '' : 's'} in the vault
              {plan.penaltyArmed && plan.penaltyArmedOn ? ` · armed on ${plan.penaltyArmedOn}` : ''}
              {plan.disarmRequestedOn ? ' · disarming after tonight' : ''}
            </p>
          </div>
        </div>

        <ul className="vault-rules text-sm mt-3">
          <li>
            A missed must-do ({mustDo}) deletes {s.penaltyPerMiss} photo{s.penaltyPerMiss === 1 ? '' : 's'}, up to {s.penaltyDailyCap} a day.
          </li>
          <li>Each day is judged at midnight, once it is over. You can finish tasks any time before then.</li>
          <li>Skipping a whole day without opening the plan counts as one miss (last 3 days only).</li>
          <li>Only the app’s own copies are deleted. Your original files are never touched.</li>
          <li>Disarming takes effect after the next midnight judgement, so you cannot dodge tonight.</li>
        </ul>

        {!plan.penaltyArmed && (
          <div className="mt-4 space-y-3">
            <label className="flex items-start gap-2 text-sm cursor-pointer">
              <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-1" />
              <span>I understand that a missed must-do task permanently deletes a photo from this vault.</span>
            </label>
            <button type="button" className="btn-primary" disabled={!ack || count === 0} onClick={arm}>
              Arm the penalty
            </button>
            {count === 0 && <p className="ticker">add at least one photo first</p>}
          </div>
        )}
        {plan.penaltyArmed && !plan.disarmRequestedOn && (
          <button type="button" className="btn-ghost mt-4" onClick={requestDisarm}>
            Request disarm
          </button>
        )}
        {plan.penaltyArmed && plan.disarmRequestedOn && (
          <button type="button" className="btn-ghost mt-4" onClick={cancelDisarm}>
            Cancel disarm
          </button>
        )}
      </div>

      <div className="surface-card">
        <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
          <p className="ticker" style={{ color: 'var(--accent)' }}>
            vault · stored only in this browser
          </p>
          <button type="button" className="btn-ghost" disabled={busy} onClick={() => fileRef.current?.click()}>
            <ImagePlus className="w-4 h-4 inline mr-1.5" />
            {busy ? 'Adding…' : 'Add photos'}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => void onFiles(e.target.files)}
          />
        </div>
        {thumbs.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Pick the pictures you want at stake. The app stores its own copies, so your originals stay safe, and the vault does not sync to other devices.
          </p>
        ) : (
          <div className="vault-grid">
            {thumbs.map((t) => (
              <img key={t.id} src={t.url} alt="" loading="lazy" />
            ))}
          </div>
        )}
        {count > thumbs.length && <p className="ticker mt-2">+{count - thumbs.length} more not shown</p>}
      </div>

      <div className="surface-card">
        <p className="ticker mb-3" style={{ color: 'var(--accent)' }}>
          judgement log
        </p>
        {plan.penaltyLog.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            Nothing yet. Each night’s result shows up here.
          </p>
        ) : (
          <ul className="space-y-2">
            {[...plan.penaltyLog].reverse().slice(0, 10).map((e) => (
              <li key={`${e.date}-${e.missed.length}`} className="log-row">
                <b className="font-display">{e.date}</b>
                <span>
                  {e.missed.length} missed · {e.deleted} deleted
                  {e.note ? ` · ${e.note}` : ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};

/* ==========================================================================
   GLOBAL MODAL: shows each queued photo, dissolves it, then deletes the copy
   ========================================================================== */
interface PenaltyModalProps {
  plan: PlanState;
  onResolved: (photoId: string) => void;
}

export const PenaltyModal: FC<PenaltyModalProps> = ({ plan, onResolved }) => {
  const currentId = plan.pendingDeletions[0];
  const [url, setUrl] = useState<string | null>(null);
  const [phase, setPhase] = useState<'show' | 'dissolve'>('show');
  const [secs, setSecs] = useState(10);
  const doneRef = useRef(false);

  useEffect(() => {
    let revoke: string | null = null;
    let cancelled = false;
    doneRef.current = false;
    setPhase('show');
    setSecs(10);
    setUrl(null);
    void (async () => {
      try {
        const photo = await getPhoto(currentId);
        if (cancelled) return;
        if (!photo) {
          onResolved(currentId); // already gone, just clear the queue
          return;
        }
        revoke = URL.createObjectURL(photo.blob);
        setUrl(revoke);
      } catch {
        if (!cancelled) onResolved(currentId);
      }
    })();
    return () => {
      cancelled = true;
      if (revoke) URL.revokeObjectURL(revoke);
    };
    // onResolved is stable enough for this one-shot load per photo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId]);

  const dissolve = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    setPhase('dissolve');
    window.setTimeout(() => {
      void deletePhoto(currentId)
        .catch(() => undefined)
        .then(() => onResolved(currentId));
    }, 2200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId]);

  useEffect(() => {
    if (!url || phase !== 'show') return;
    if (secs <= 0) {
      dissolve();
      return;
    }
    const t = window.setTimeout(() => setSecs((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [url, phase, secs, dissolve]);

  const last = plan.penaltyLog[plan.penaltyLog.length - 1];
  const left = plan.pendingDeletions.length;

  if (!url) return null;

  return (
    <div className="penalty-modal" role="alertdialog" aria-label="Penalty">
      <div className="penalty-card" data-phase={phase}>
        <p className="ticker" style={{ color: 'var(--danger)' }}>
          // judgement · {left} photo{left === 1 ? '' : 's'} left in the queue
        </p>
        <h3 className="font-display penalty-title">You missed it</h3>
        {last && last.missed.length > 0 && (
          <p className="text-sm penalty-missed">
            {last.date}: {last.missed.slice(0, 3).join(' · ')}
            {last.missed.length > 3 ? ` · +${last.missed.length - 3} more` : ''}
          </p>
        )}
        <div className="penalty-photo">
          <img src={url} alt="" />
          <div className="penalty-ash" aria-hidden="true" />
        </div>
        {phase === 'show' ? (
          <>
            <p className="ticker">this copy dissolves in {secs}s · your original file is not touched</p>
            <button type="button" className="btn-primary mt-3" onClick={dissolve}>
              Let it go
            </button>
          </>
        ) : (
          <p className="ticker" style={{ color: 'var(--danger)' }}>
            gone.
          </p>
        )}
      </div>
    </div>
  );
};
