/**
 * Hourly weather for the Smart Daily Plan, from Open-Meteo (no API key required).
 * Pure helpers are separated from the network call so they can be tested offline.
 */

export interface WeatherLocation {
  name: string;
  latitude: number;
  longitude: number;
}

/** Placeholder location. Change to your own city's coordinates. */
export const DEFAULT_WEATHER_LOCATION: WeatherLocation = {
  name: 'Shanghai',
  latitude: 31.2304,
  longitude: 121.4737,
};

export interface HourlyWeather {
  /** Local time from Open-Meteo, format "YYYY-MM-DDTHH:00". */
  time: string;
  temperatureC: number | null;
  /** Chance of precipitation, 0–100. */
  rainChance: number | null;
  precipitationMm: number | null;
}

export interface WalkWindow {
  startTime: string;
  endTime: string;
  averageRainChance: number;
}

export function buildForecastUrl(location: WeatherLocation, forecastDays = 2): string {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    hourly: 'temperature_2m,precipitation_probability,precipitation',
    forecast_days: String(forecastDays),
    timezone: 'auto',
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** Turns Open-Meteo's column-based JSON into one record per hour. Throws if the shape is wrong. */
export function parseOpenMeteo(json: unknown): HourlyWeather[] {
  const hourly = (json as { hourly?: Record<string, unknown> } | null)?.hourly;
  if (!hourly || !Array.isArray(hourly.time)) {
    throw new Error('Unexpected forecast format');
  }
  const times = hourly.time as unknown[];
  const temps = asArray(hourly.temperature_2m);
  const rain = asArray(hourly.precipitation_probability);
  const precip = asArray(hourly.precipitation);

  return times
    .filter((t): t is string => typeof t === 'string')
    .map((time, i) => ({
      time,
      temperatureC: asNumber(temps[i]),
      rainChance: asNumber(rain[i]),
      precipitationMm: asNumber(precip[i]),
    }));
}

export async function fetchHourlyWeather(location: WeatherLocation, signal?: AbortSignal): Promise<HourlyWeather[]> {
  const response = await fetch(buildForecastUrl(location), { signal });
  if (!response.ok) {
    throw new Error(`Forecast request failed (${response.status})`);
  }
  return parseOpenMeteo(await response.json());
}

/**
 * Finds the consecutive window of `length` hours, starting at or after `fromTime`,
 * with the lowest average rain chance. `fromTime` uses the same "YYYY-MM-DDTHH:00" format.
 */
export function bestWalkWindow(hours: HourlyWeather[], fromTime: string, length = 2): WalkWindow | null {
  const candidates = hours.filter((h) => h.time >= fromTime && h.rainChance !== null);
  let best: WalkWindow | null = null;

  for (let i = 0; i + length <= candidates.length; i++) {
    const slice = candidates.slice(i, i + length);
    const average = slice.reduce((sum, h) => sum + (h.rainChance ?? 0), 0) / length;
    if (best === null || average < best.averageRainChance) {
      best = {
        startTime: slice[0].time,
        endTime: slice[slice.length - 1].time,
        averageRainChance: Math.round(average),
      };
    }
  }
  return best;
}

/** "YYYY-MM-DDTHH:00" for the given local date and hour. */
export function hourKey(date: string, hour: number): string {
  return `${date}T${String(hour).padStart(2, '0')}:00`;
}
