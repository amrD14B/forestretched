/**
 * Weather via Open-Meteo (free, no API key, CORS enabled).
 * Returns the hourly chance of rain for one local calendar day.
 */

export interface HourWeather {
  hour: number; // 0-23, local time at the location
  rain: number; // precipitation probability, 0-100
  temp: number; // degrees C
  code: number; // WMO weather code
}

export interface GeoPlace {
  name: string;
  lat: number;
  lon: number;
}

const CACHE_MS = 30 * 60 * 1000;

interface CacheEntry {
  at: number;
  hours: HourWeather[];
}

export async function fetchDayWeather(lat: number, lon: number, date: string): Promise<HourWeather[]> {
  const key = `forestretched-weather:${lat.toFixed(2)},${lon.toFixed(2)}:${date}`;
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const c = JSON.parse(raw) as CacheEntry;
      if (Date.now() - c.at < CACHE_MS && Array.isArray(c.hours) && c.hours.length > 0) return c.hours;
    }
  } catch {
    /* ignore a bad cache entry */
  }

  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&hourly=temperature_2m,precipitation_probability,weather_code&timezone=auto&forecast_days=3`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Weather request failed (${res.status})`);
  const data = (await res.json()) as {
    hourly?: { time: string[]; temperature_2m: number[]; precipitation_probability: Array<number | null>; weather_code: number[] };
  };
  const h = data.hourly;
  if (!h) throw new Error('Weather response had no hourly data');
  const hours: HourWeather[] = [];
  h.time.forEach((t, i) => {
    if (!t.startsWith(date)) return;
    hours.push({
      hour: Number(t.slice(11, 13)),
      rain: Math.round(h.precipitation_probability[i] ?? 0),
      temp: Math.round(h.temperature_2m[i] ?? 0),
      code: h.weather_code[i] ?? 0,
    });
  });
  try {
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), hours } satisfies CacheEntry));
  } catch {
    /* storage may be full or blocked */
  }
  return hours;
}

export async function searchPlace(query: string): Promise<GeoPlace[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const res = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=en&format=json`,
  );
  if (!res.ok) throw new Error('Place search failed');
  const data = (await res.json()) as { results?: Array<{ name: string; admin1?: string; country?: string; latitude: number; longitude: number }> };
  return (data.results ?? []).map((r) => ({
    name: [r.name, r.admin1, r.country].filter(Boolean).join(', '),
    lat: r.latitude,
    lon: r.longitude,
  }));
}

export function currentPosition(): Promise<GeoPlace> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Location is not available in this browser'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ name: 'My location', lat: p.coords.latitude, lon: p.coords.longitude }),
      () => reject(new Error('Location permission was denied')),
      { timeout: 10000, maximumAge: 600000 },
    );
  });
}

/** WMO code -> short label + icon family. */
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
