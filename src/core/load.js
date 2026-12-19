import { INTENSITY_WEIGHT } from './constants.js';
import { diffDays } from './dates.js';

export const DECAY = 0.6; // each day back counts 60% of the day after
export const LOOKBACK_DAYS = 7;
export const DEMANDING_PLANNED_LOAD = 70; // e.g. 45 min hard, 70 min moderate

export function clampIntensity(i) {
  const n = Math.round(Number(i));
  return n >= 1 && n <= 3 ? n : 2;
}

export function intensityWeight(i) {
  return INTENSITY_WEIGHT[clampIntensity(i)];
}

/** Only completed or partial sessions are actual training. */
export function isActualSession(s) {
  return !!s && (s.status === 'completed' || s.status === 'partial');
}

export function sessionLoad(s) {
  return ((Number(s.actualDurationSeconds) || 0) / 60) * intensityWeight(s.intensity);
}

export function plannedLoad(p) {
  return (Number(p.expectedDurationMinutes) || 0) * intensityWeight(p.expectedIntensity);
}

export function isDemandingPlanned(p) {
  return plannedLoad(p) >= DEMANDING_PLANNED_LOAD;
}

/** Exponentially decayed sum of actual training load up to and including `date`. */
export function fatigueScore(sessions, date) {
  let total = 0;
  for (const s of sessions) {
    if (!isActualSession(s)) continue;
    const ago = diffDays(date, s.date);
    if (ago < 0 || ago >= LOOKBACK_DAYS) continue;
    total += sessionLoad(s) * Math.pow(DECAY, ago);
  }
  return total;
}
