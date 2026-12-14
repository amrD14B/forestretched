import { useMemo, type FC } from 'react';
import type { ActivityLog, DailyEntry, MemoryItem, StudySessionLog } from '../types';
import { formatDisplayDate, formatIsoDate } from '../utils/storage';

interface CalendarHeatmapProps {
  dailyEntries: DailyEntry[];
  activityLogs: ActivityLog[];
  studySessions: StudySessionLog[];
  memories: MemoryItem[];
  onSelectDate: (isoDate: string) => void;
}

export const CalendarHeatmap: FC<CalendarHeatmapProps> = ({
  dailyEntries,
  activityLogs,
  studySessions,
  memories,
  onSelectDate,
}) => {
  const { weeks, activeDaysCount, monthLabels } = useMemo(() => {
    const scoreByDate = new Map<string, number>();
    const bump = (date: string, amount: number) => {
      scoreByDate.set(date, Math.min(3, (scoreByDate.get(date) ?? 0) + amount));
    };

    dailyEntries.forEach((d) => bump(d.date, 1));
    activityLogs.forEach((a) => {
      if (a.walkingKm > 0 || a.workoutCompleted) bump(a.date, 1);
    });
    studySessions.forEach((s) => bump(s.date, 1));
    memories.forEach((m) => bump(m.date, 1));

    const totalWeeks = 26;
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const endDate = new Date(today);
    endDate.setDate(today.getDate() + (6 - today.getDay()));

    const startDate = new Date(endDate);
    startDate.setDate(endDate.getDate() - (totalWeeks * 7 - 1));

    const cols: Array<Array<{ iso: string; level: number; isFuture: boolean }>> = [];
    const months: Array<{ colIndex: number; label: string }> = [];
    let lastMonth = -1;
    let activeCount = 0;

    const cursor = new Date(startDate);
    for (let w = 0; w < totalWeeks; w++) {
      const col: Array<{ iso: string; level: number; isFuture: boolean }> = [];
      for (let d = 0; d < 7; d++) {
        const iso = formatIsoDate(cursor);
        const isFuture = cursor > today;
        const level = isFuture ? 0 : Math.min(3, scoreByDate.get(iso) ?? 0);
        if (level > 0) activeCount++;
        const m = cursor.getMonth();
        if (d === 0 && m !== lastMonth) {
          months.push({
            colIndex: w,
            label: cursor.toLocaleDateString('en-US', { month: 'short' }),
          });
          lastMonth = m;
        }
        col.push({ iso, level, isFuture });
        cursor.setDate(cursor.getDate() + 1);
      }
      cols.push(col);
    }

    return { weeks: cols, activeDaysCount: activeCount, monthLabels: months };
  }, [dailyEntries, activityLogs, studySessions, memories]);

  const cellColor = (level: number, isFuture: boolean) => {
    if (isFuture) return 'transparent';
    if (level === 0) return 'var(--heat-0)';
    if (level === 1) return 'var(--heat-1)';
    if (level === 2) return 'var(--heat-2)';
    return 'var(--heat-3)';
  };

  return (
    <div className="surface-card rounded-2xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="font-display text-lg font-semibold tracking-tight">
            Life Activity Calendar
          </h3>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {activeDaysCount} active {activeDaysCount === 1 ? 'day' : 'days'} logged across the last 26 weeks (journal, activity, study, memories).
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-[11px] font-mono-code" style={{ color: 'var(--text-muted)' }}>
          <span>Quiet</span>
          {[0, 1, 2, 3].map((lvl) => (
            <span
              key={lvl}
              className="w-3 h-3 rounded-[3px] inline-block"
              style={{ backgroundColor: cellColor(lvl, false) }}
            />
          ))}
          <span>Active</span>
        </div>
      </div>

      <div className="overflow-x-auto pb-3 pt-3">
        <div className="heat-iso inline-block min-w-full">
          <div className="flex gap-[4px] mb-1.5 pl-7 relative h-4">
            {monthLabels.map((m) => (
              <span
                key={`${m.colIndex}-${m.label}`}
                className="text-[10px] font-mono-code absolute"
                style={{ left: `${28 + m.colIndex * 16}px`, color: 'var(--text-muted)' }}
              >
                {m.label}
              </span>
            ))}
          </div>

          <div className="flex items-start gap-2">
            <div
              className="flex flex-col justify-between text-[10px] font-mono-code h-[108px] py-0.5 select-none w-5"
              style={{ color: 'var(--text-muted)' }}
            >
              <span>M</span>
              <span>W</span>
              <span>F</span>
            </div>

            <div className="flex gap-[4px]">
              {weeks.map((week, wIdx) => (
                <div key={wIdx} className="flex flex-col gap-[4px]">
                  {week.map((cell) => (
                    <button
                      key={cell.iso}
                      type="button"
                      disabled={cell.isFuture}
                      onClick={() => onSelectDate(cell.iso)}
                      title={
                        cell.isFuture
                          ? ''
                          : `${formatDisplayDate(cell.iso)} — ${
                              cell.level === 0 ? 'No record yet' : 'Click to open journal'
                            }`
                      }
                      className="heat-cell w-3 h-3 rounded-[3px] transition-transform hover:scale-125 focus:outline-none disabled:cursor-default disabled:hover:scale-100"
                      data-lvl={cell.level}
                      style={{
                        backgroundColor: cellColor(cell.level, cell.isFuture),
                        border: cell.isFuture ? 'none' : '1px solid rgba(255,255,255,0.03)',
                      }}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
