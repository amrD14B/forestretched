import { useRef, useState, type ChangeEvent, type FC } from 'react';
import { Download, Upload, HardDrive, X, ShieldCheck, RotateCcw } from 'lucide-react';
import type { ArchiveData } from '../types';
import { getStorageStats } from '../utils/storage';

interface BackupModalProps {
  open: boolean;
  onClose: () => void;
  onExport: () => void;
  onImport: (data: ArchiveData) => void;
  onFactoryReset: () => void;
  onNotify: (text: string, type?: 'info' | 'success' | 'error') => void;
}

export const BackupModal: FC<BackupModalProps> = ({
  open,
  onClose,
  onExport,
  onImport,
  onFactoryReset,
  onNotify,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!open) return null;

  const stats = getStorageStats();

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as ArchiveData;
      if (!parsed || !parsed.profile || !Array.isArray(parsed.dailyEntries)) {
        throw new Error('Invalid Forestretched backup JSON format.');
      }
      onImport(parsed);
      onNotify('Backup restored successfully.', 'success');
      onClose();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not import JSON file.', 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="system-frame w-full max-w-lg rounded-2xl p-6 space-y-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display text-xl font-semibold">System Backup & Storage</h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              100% local-first browser storage. Export JSON backups regularly.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/5" style={{ color: 'var(--text-muted)' }}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="rounded-xl p-4 space-y-2 border" style={{ backgroundColor: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between text-xs font-mono-code">
            <span className="inline-flex items-center gap-1.5">
              <HardDrive className="w-3.5 h-3.5" style={{ color: 'var(--accent)' }} />
              Local Storage Usage
            </span>
            <span>
              {stats.usedKb} KB / {stats.quotaKb} KB ({stats.percent}%)
            </span>
          </div>
          <div className="w-full h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--heat-0)' }}>
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${Math.max(2, stats.percent)}%`,
                backgroundColor: stats.percent > 80 ? 'var(--danger)' : 'var(--accent)',
              }}
            />
          </div>
          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            User-uploaded photos are automatically compressed (max 1280px JPEG) before saving.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button type="button" onClick={onExport} className="btn-primary">
            <Download className="w-4 h-4" />
            Export .JSON Backup
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className="btn-ghost">
            <Upload className="w-4 h-4" />
            Restore .JSON Backup
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" onChange={handleFileChange} className="hidden" />
        </div>

        <div className="rounded-xl p-4 border space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
          <p className="text-xs font-medium">Reset System to Clean Level 1 (0 XP)</p>
          <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Export a backup first. This clears all local logs and restarts at Level 1 with your default profile and ¥3,333 opening balance.
          </p>
          {!confirmReset ? (
            <button type="button" onClick={() => setConfirmReset(true)} className="btn-ghost text-xs" style={{ color: 'var(--danger)' }}>
              <RotateCcw className="w-3.5 h-3.5" /> Reset All Local Data
            </button>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onFactoryReset();
                  setConfirmReset(false);
                  onClose();
                }}
                className="btn-ghost text-xs font-semibold"
                style={{ borderColor: 'var(--danger)', color: 'var(--danger)' }}
              >
                Confirm Reset to Level 1
              </button>
              <button type="button" onClick={() => setConfirmReset(false)} className="btn-ghost text-xs">
                Cancel
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
          <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
          <span>No external servers, no bank connections, full personal data ownership.</span>
        </div>
      </div>
    </div>
  );
};
