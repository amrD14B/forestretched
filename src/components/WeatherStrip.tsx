import { useEffect, useState } from 'react';
import { Cloud, CloudRain, CloudSun, Footprints, Sun, WifiOff } from 'lucide-react';
import { todayIsoLocal } from '../utils/quests';
import { DEFAULT_WEATHER_LOCATION, bestWalkWindow, fetchHourlyWeather, hourKey, type HourlyWeather } from '../utils/weather';
import './WeatherStrip.css';

const HOURS_SHOWN = 12;

type LoadState = { status: 'loading' } | { status: 'ready'; hours: HourlyWeather[] } | { status: 'error' };

function rainIcon(chance: number) {
  if (chance < 20) return <Sun size={18} aria-hidden="true" />;
  if (chance < 40) return <CloudSun size={18} aria-hidden="true" />;
  if (chance < 70) return <Cloud size={18} aria-hidden="true" />;
  return <CloudRain size={18} aria-hidden="true" />;
}

function rainTone(chance: number): 'calm' | 'watch' | 'wet' {
  if (chance < 30) return 'calm';
  if (chance < 60) return 'watch';
  return 'wet';
}

const clock = (time: string) => time.slice(11, 16);

export function WeatherStrip() {
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    fetchHourlyWeather(DEFAULT_WEATHER_LOCATION, controller.signal)
      .then((hours) => setState({ status: 'ready', hours }))
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error' });
      });
    return () => controller.abort();
  }, []);

  if (state.status !== 'ready') {
    return (
      <div className="wx-root wx-muted" role="status" aria-label={state.status === 'error' ? 'Weather unavailable' : 'Loading weather'}>
        {state.status === 'error' ? <WifiOff size={18} aria-hidden="true" /> : <Cloud size={18} aria-hidden="true" />}
      </div>
    );
  }

  const today = todayIsoLocal();
  const from = hourKey(today, new Date().getHours());
  const upcoming = state.hours.filter((h) => h.time >= from).slice(0, HOURS_SHOWN);
  const best = bestWalkWindow(state.hours, from, 2);

  return (
    <div className="wx-root">
      <div className="wx-head">
        <span className="wx-place">{DEFAULT_WEATHER_LOCATION.name}</span>
        {best && (
          <span className="wx-best" title="Best walking window">
            <Footprints size={16} aria-hidden="true" /> {clock(best.startTime)}–{clock(best.endTime)}
          </span>
        )}
      </div>
      <ol className="wx-track" aria-label="Hourly weather">
        {upcoming.map((h) => {
          const chance = h.rainChance ?? 0;
          return (
            <li key={h.time} className={`wx-hour wx-${rainTone(chance)}`}>
              <span className="wx-clock">{clock(h.time)}</span>
              <span className="wx-icon">{rainIcon(chance)}</span>
              <span className="wx-rain-bar" aria-hidden="true">
                <span style={{ height: `${Math.max(4, chance)}%` }} />
              </span>
              <span className="wx-rain">{h.rainChance === null ? '–' : `${chance}%`}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
