import { useEffect, useMemo, useRef, type FC } from 'react';
import { Cloud, CloudFog, CloudLightning, CloudRain, CloudSnow, Sun, Umbrella } from 'lucide-react';
import type { PlanTask } from '../types';
import { describeCode, type HourWeather } from '../utils/weather';

interface WeatherTimelineProps {
  hours: HourWeather[];
  tasks: PlanTask[];
  wake: string;
  sleep: string;
  placeName: string;
  isToday: boolean;
}

const ICONS = {
  sun: Sun,
  cloud: Cloud,
  fog: CloudFog,
  rain: CloudRain,
  snow: CloudSnow,
  storm: CloudLightning,
};

const KIND_COLOR: Record<PlanTask['kind'], string> = {
  study: 'var(--accent)',
  review: '#b46bff',
  workout: '#ff3d6e',
  walk: '#5ee08a',
  budget: '#ffc933',
  bonus: '#4aa8ff',
};

function rainColor(p: number): string {
  if (p >= 60) return '#4aa8ff';
  if (p >= 30) return '#7fc3ff88';
  return '#7fc3ff33';
}

export const WeatherTimeline: FC<WeatherTimelineProps> = ({ hours, tasks, wake, sleep, placeName, isToday }) => {
  const scroller = useRef<HTMLDivElement>(null);
  const startH = Math.max(0, Math.floor(Number(wake.slice(0, 2))));
  const endH = Math.min(23, Math.ceil(Number(sleep.slice(0, 2))));
  const shown = useMemo(() => hours.filter((h) => h.hour >= startH && h.hour <= endH), [hours, startH, endH]);
  const nowHour = new Date().getHours();

  const peak = useMemo(() => [...shown].sort((a, b) => b.rain - a.rain)[0], [shown]);
  const best = useMemo(() => {
    let pick: { hour: number; rain: number } | null = null;
    for (let i = 0; i < shown.length - 1; i += 1) {
      const h = shown[i];
      if (h.hour < 8 || h.hour > 20) continue;
      const worst = Math.max(h.rain, shown[i + 1].rain);
      if (!pick || worst < pick.rain) pick = { hour: h.hour, rain: worst };
    }
    return pick;
  }, [shown]);

  const taskByHour = useMemo(() => {
    const m = new Map<number, PlanTask[]>();
    for (const t of tasks) {
      if (!t.start) continue;
      const h = Number(t.start.slice(0, 2));
      m.set(h, [...(m.get(h) ?? []), t]);
    }
    return m;
  }, [tasks]);

  useEffect(() => {
    const el = scroller.current;
    if (!el || !isToday) return;
    const col = el.querySelector<HTMLElement>('[data-now="true"]');
    if (col) el.scrollTo({ left: Math.max(0, col.offsetLeft - 80), behavior: 'smooth' });
  }, [isToday, shown.length]);

  if (shown.length === 0) {
    return (
      <div className="surface-card">
        <p className="ticker">no weather data for this day yet</p>
      </div>
    );
  }

  return (
    <div className="surface-card weather-card plan-weather-art">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <p className="ticker" style={{ color: 'var(--accent)' }}>
          <Umbrella className="w-3.5 h-3.5 inline mr-1.5" />
          weather · {placeName}
        </p>
        <p className="ticker">
          {peak && peak.rain >= 30 ? `rain peaks ${peak.rain}% at ${String(peak.hour).padStart(2, '0')}:00` : 'little rain expected'}
          {best ? ` · driest window ${String(best.hour).padStart(2, '0')}:00 (${best.rain}%)` : ''}
        </p>
      </div>

      <div className="weather-strip" ref={scroller}>
        {shown.map((h) => {
          const info = describeCode(h.code);
          const Icon = ICONS[info.kind];
          const tasksHere = taskByHour.get(h.hour) ?? [];
          const isBest = best && (h.hour === best.hour || h.hour === best.hour + 1);
          return (
            <div
              key={h.hour}
              className="wx-col"
              data-now={isToday && h.hour === nowHour}
              data-best={!!isBest}
              title={`${String(h.hour).padStart(2, '0')}:00 · ${info.label} · ${h.temp}°C · ${h.rain}% rain`}
            >
              <span className="wx-hour font-display">{String(h.hour).padStart(2, '0')}</span>
              <Icon className="w-4 h-4 wx-icon" data-kind={info.kind} />
              <span className="wx-temp">{h.temp}°</span>
              <div className="wx-bar">
                <i style={{ height: `${Math.max(4, h.rain)}%`, background: rainColor(h.rain) }} />
              </div>
              <span className="wx-pct" data-high={h.rain >= 60}>
                {h.rain}%
              </span>
              <div className="wx-tasks">
                {tasksHere.slice(0, 3).map((t) => (
                  <b key={t.id} style={{ background: KIND_COLOR[t.kind] }} title={t.title} />
                ))}
              </div>
            </div>
          );
        })}
      </div>
      <p className="ticker mt-2">
        bars show chance of rain per hour · dots are your tasks · outlined hours are the driest window
      </p>
    </div>
  );
};
