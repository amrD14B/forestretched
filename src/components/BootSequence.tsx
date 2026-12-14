import { useEffect, useState, type FC } from 'react';

interface BootSequenceProps {
  name: string;
  level: number;
  rank: string;
  onDone: () => void;
}

export const BootSequence: FC<BootSequenceProps> = ({ name, level, rank, onDone }) => {
  const lines = [
    '> initializing system core ............ ok',
    '> syncing cloud archive ............... ok',
    '> verifying player identity ........... ok',
    `> rank ${rank} confirmed · level ${String(level).padStart(2, '0')}`,
  ];
  const [shown, setShown] = useState(0);
  const [final, setFinal] = useState(false);

  useEffect(() => {
    const timers: number[] = [];
    lines.forEach((_, i) => timers.push(window.setTimeout(() => setShown(i + 1), 280 * (i + 1))));
    timers.push(window.setTimeout(() => setFinal(true), 280 * lines.length + 350));
    timers.push(window.setTimeout(onDone, 280 * lines.length + 1700));
    const skip = () => onDone();
    window.addEventListener('keydown', skip);
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
      window.removeEventListener('keydown', skip);
    };
    // runs once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="boot" onClick={onDone} role="status" aria-label="System starting">
      <div className="boot-scan" />
      <div className="boot-inner">
        <div className="space-y-1.5 font-mono-code text-xs sm:text-sm" style={{ color: 'var(--accent)' }}>
          {lines.slice(0, shown).map((l) => (
            <p key={l}>{l}</p>
          ))}
          {!final && <span className="boot-caret">█</span>}
        </div>
        {final && (
          <div className="boot-final">
            <p className="ticker">player detected</p>
            <h2 className="boot-name font-display">{name}</h2>
            <p className="ticker" style={{ color: 'var(--accent)' }}>
              welcome back to the system
            </p>
          </div>
        )}
        <p className="ticker boot-skip">click or press any key to skip</p>
      </div>
    </div>
  );
};
