import type { LngLat } from "./geo";

export interface DayForecast {
  date: string;
  rainMm: number;
  windKmh: number;
  windFromDegrees: number;
}

export async function loadForecast([lng, lat]: LngLat, signal?: AbortSignal): Promise<DayForecast[]> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lng.toFixed(4),
    daily: "precipitation_sum,wind_speed_10m_max,wind_direction_10m_dominant",
    forecast_days: "3",
    timezone: "auto",
  }).toString();
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Open-Meteo: HTTP ${response.status}`);
  const { daily } = await response.json();
  return daily.time.map((date: string, i: number) => ({
    date,
    rainMm: daily.precipitation_sum[i],
    windKmh: daily.wind_speed_10m_max[i],
    windFromDegrees: daily.wind_direction_10m_dominant[i],
  }));
}

const COMPASS = ["N", "NE", "L", "SE", "S", "SO", "O", "NO"];

export function compass(degrees: number): string {
  return COMPASS[Math.round(degrees / 45) % 8];
}
