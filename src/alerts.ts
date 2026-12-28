import type { Fire } from "./fires";
import type { DayForecast } from "./weather";

/** What has already been seen or announced, kept between visits. */
export interface AlertState {
  /** Area and radius the state refers to. */
  scope: string;
  /** Detection key to detection time (ms). Missing until the first successful load. */
  fires?: Record<string, number>;
  /** Dates of the rain alerts already sent. */
  rainDates: string[];
}

export interface AlertInput {
  scope: string;
  /** Detections near the area, or null if they could not be loaded. */
  fires: Fire[] | null;
  /** Forecast for the area, or null if it could not be loaded. */
  days: DayForecast[] | null;
  thresholdMm: number;
  now: Date;
}

const KEEP_MS = 72 * 3_600_000;

export function fireKey({ position, time, satellite }: Fire): string {
  return `${satellite}|${time.getTime()}|${position[0]},${position[1]}`;
}

/**
 * Returns what is new since the previous state. The first load of a scope only
 * records the existing detections, which the map already shows. Heavy rain is
 * announced even on the first load, once per date.
 */
export function checkAlerts(previous: AlertState | null, input: AlertInput) {
  const state: AlertState =
    previous?.scope === input.scope ? previous : { scope: input.scope, rainDates: [] };

  let newFires: Fire[] = [];
  let seen = state.fires;
  if (input.fires) {
    if (seen) newFires = input.fires.filter((f) => !(fireKey(f) in state.fires!));
    // Old keys are kept for a while so a partial download does not repeat alerts.
    const oldest = input.now.getTime() - KEEP_MS;
    seen = Object.fromEntries([
      ...Object.entries(seen ?? {}).filter(([, time]) => time >= oldest),
      ...input.fires.map((f) => [fireKey(f), f.time.getTime()] as const),
    ]);
  }

  let rain: DayForecast[] = [];
  let rainDates = state.rainDates;
  if (input.days) {
    rain = input.days.filter((d) => d.rainMm >= input.thresholdMm && !rainDates.includes(d.date));
    const first = input.days[0]?.date ?? "";
    rainDates = [...rainDates.filter((date) => date >= first), ...rain.map((d) => d.date)];
  }

  return { state: { scope: input.scope, fires: seen, rainDates }, newFires, rain };
}
