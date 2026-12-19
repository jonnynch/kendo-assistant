import { addDays, diffDays } from '../core/dates.js';

const local = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };

export const fmtDateLong = (iso) => local(iso).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const fmtDateShort = (iso) => local(iso).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

export function relativeDay(iso, today) {
  const n = diffDays(iso, today);
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  return fmtDateShort(iso);
}

export function fmtDuration(sec) {
  sec = Math.max(0, Math.round(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  if (!m) return `${s} s`;
  return s ? `${m} min ${s} s` : `${m} min`;
}

export const fmtMinutes = (sec) => `${Math.max(1, Math.round(sec / 60))} min`;

export function targetText(item) {
  const parts = [fmtDuration(item.targetDurationSeconds)];
  if (item.targetRepetitions) parts.push(`${item.targetRepetitions} reps`);
  return parts.join(' · ');
}

export { addDays };
