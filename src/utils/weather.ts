/**
 * Open-Meteo helpers shared by the dashboard WeatherStrip and Smart Daily Plan.
 * Free endpoints; no API key required.
 */
export interface HourWeather { hour: number; rain: number; temp: number; code: number; }
export interface GeoPlace { name: string; lat: number; lon: number; }
export interface WeatherLocation { name: string; latitude: number; longitude: number; }
export interface HourlyWeather {
  time: string;
  temperatureC: number | null;
  rainChance: number | null;
  precipitationMm: number | null;
  weatherCode: number | null;
}
export interface WalkWindow { startTime: string; endTime: string; averageRainChance: number; }

export const DEFAULT_WEATHER_LOCATION: WeatherLocation = {
  name: 'Jinhua, Zhejiang, China',
  latitude: 29.0792,
  longitude: 119.6478,
};
const CACHE_MS = 30 * 60 * 1000;
interface CacheEntry { at: number; hours: HourWeather[]; }

export function buildForecastUrl(location: WeatherLocation, forecastDays = 3): string {
  const params = new URLSearchParams({
    latitude: String(location.latitude),
    longitude: String(location.longitude),
    hourly: 'temperature_2m,precipitation_probability,precipitation,weather_code',
    forecast_days: String(forecastDays),
    timezone: 'auto',
  });
  return `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
}
function asArray(value: unknown): unknown[] { return Array.isArray(value) ? value : []; }
function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}
export function parseOpenMeteo(json: unknown): HourlyWeather[] {
  const hourly = (json as { hourly?: Record<string, unknown> } | null)?.hourly;
  if (!hourly || !Array.isArray(hourly.time)) throw new Error('Unexpected forecast format');
  const times = hourly.time as unknown[];
  const temps = asArray(hourly.temperature_2m);
  const rain = asArray(hourly.precipitation_probability);
  const precip = asArray(hourly.precipitation);
  const codes = asArray(hourly.weather_code);
  return times.filter((time): time is string => typeof time === 'string').map((time, i) => ({
    time,
    temperatureC: asNumber(temps[i]),
    rainChance: asNumber(rain[i]),
    precipitationMm: asNumber(precip[i]),
    weatherCode: asNumber(codes[i]),
  }));
}
export async function fetchHourlyWeather(location: WeatherLocation, signal?: AbortSignal): Promise<HourlyWeather[]> {
  const response = await fetch(buildForecastUrl(location), { signal });
  if (!response.ok) throw new Error(`Forecast request failed (${response.status})`);
  return parseOpenMeteo(await response.json());
}

/** Hourly chance of rain for one local date, used by the original dashboard widget. */
export async function fetchDayWeather(lat: number, lon: number, date: string): Promise<HourWeather[]> {
  const key = `forestretched-weather:${lat.toFixed(2)},${lon.toFixed(2)}:${date}`;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const cached = JSON.parse(raw) as CacheEntry;
      if (Date.now() - cached.at < CACHE_MS && Array.isArray(cached.hours) && cached.hours.length) return cached.hours;
    }
  } catch { /* ignore cache errors */ }
  const forecast = await fetchHourlyWeather({ name: 'Selected location', latitude: lat, longitude: lon });
  const hours = forecast.filter((item) => item.time.startsWith(date)).map((item) => ({
    hour: Number(item.time.slice(11, 13)),
    rain: Math.round(item.rainChance ?? 0),
    temp: Math.round(item.temperatureC ?? 0),
    code: item.weatherCode ?? 0,
  }));
  try { localStorage.setItem(key, JSON.stringify({ at: Date.now(), hours } satisfies CacheEntry)); }
  catch { /* storage may be unavailable */ }
  return hours;
}
export async function searchPlace(query: string): Promise<GeoPlace[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=en&format=json`);
  if (!response.ok) throw new Error('Place search failed');
  const data = await response.json() as {
    results?: Array<{ name: string; admin1?: string; country?: string; latitude: number; longitude: number }>;
  };
  return (data.results ?? []).map((place) => ({
    name: [place.name, place.admin1, place.country].filter(Boolean).join(', '),
    lat: place.latitude,
    lon: place.longitude,
  }));
}
export function currentPosition(): Promise<GeoPlace> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) { reject(new Error('Location is not available in this browser')); return; }
    navigator.geolocation.getCurrentPosition(
      (position) => resolve({ name: 'My location', lat: position.coords.latitude, lon: position.coords.longitude }),
      () => reject(new Error('Location permission was denied')),
      { timeout: 10000, maximumAge: 600000 },
    );
  });
}
export function bestWalkWindow(hours: HourlyWeather[], fromTime: string, length = 2): WalkWindow | null {
  const candidates = hours.filter((hour) => hour.time >= fromTime && hour.rainChance !== null);
  let best: WalkWindow | null = null;
  for (let i = 0; i + length <= candidates.length; i += 1) {
    const slice = candidates.slice(i, i + length);
    const average = slice.reduce((sum, hour) => sum + (hour.rainChance ?? 0), 0) / length;
    if (!best || average < best.averageRainChance) {
      best = { startTime: slice[0].time, endTime: slice[slice.length - 1].time, averageRainChance: Math.round(average) };
    }
  }
  return best;
}
export function hourKey(date: string, hour: number): string {
  return `${date}T${String(hour).padStart(2, '0')}:00`;
}
export function describeCode(code: number): { label: string; kind: 'sun' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm' } {
  if (code === 0) return { label: 'Clear', kind: 'sun' };
  if (code <= 3) return { label: 'Cloudy', kind: 'cloud' };
  if (code === 45 || code === 48) return { label: 'Fog', kind: 'fog' };
  if (code >= 51 && code <= 67) return { label: 'Rain', kind: 'rain' };
  if (code >= 71 && code <= 77) return { label: 'Snow', kind: 'snow' };
  if (code >= 80 && code <= 82) return { label: 'Showers', kind: 'rain' };
  if (code >= 85 && code <= 86) return { label: 'Snow showers', kind: 'snow' };
  if (code >= 95) return { label: 'Storm', kind: 'storm' };
  return { label: 'Cloudy', kind: 'cloud' };
}
