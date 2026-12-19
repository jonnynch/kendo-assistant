// Calendar-date helpers. Dates are 'YYYY-MM-DD' strings (local calendar days, no time zones).
// Arithmetic goes through UTC day numbers so DST never shifts a date.

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isISODate(v) {
  if (typeof v !== 'string') return false;
  const m = ISO.exec(v);
  if (!m) return false;
  const y = +m[1], mo = +m[2], d = +m[3];
  const t = new Date(Date.UTC(y, mo - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d;
}

export function toDayNumber(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

export function fromDayNumber(n) {
  return new Date(n * 86400000).toISOString().slice(0, 10);
}

export function addDays(iso, n) {
  return fromDayNumber(toDayNumber(iso) + n);
}

/** Whole days from b to a (a - b). */
export function diffDays(a, b) {
  return toDayNumber(a) - toDayNumber(b);
}

/** Today's local calendar date as 'YYYY-MM-DD'. */
export function localISODate(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
