// Which training categories were planned recently but not actually done. Pure.

import { diffDays } from './dates.js';
import { isActualSession } from './load.js';

export const GAP_CATEGORIES = ['footwork', 'technique', 'conditioning'];
const DOJO_SHARE = { footwork: 0.4, technique: 0.6 }; // assumed make-up of keiko

/** Seconds actually trained per category in one session. Skipped work counts for nothing. */
export function coverage(s) {
  const out = {};
  if (s.sessionType === 'dojo') {
    for (const [c, share] of Object.entries(DOJO_SHARE)) out[c] = (Number(s.actualDurationSeconds) || 0) * share;
    return out;
  }
  for (const x of s.exercises || []) {
    if (x.status !== 'skipped') out[x.categorySnapshot] = (out[x.categorySnapshot] || 0) + (Number(x.actualDurationSeconds) || 0);
  }
  return out;
}

/**
 * Shortfall over the last two days (and a finished plan today), as { category: 0..1 }.
 * Older shortfalls count half; later training in a category pays them off. Rest days are not gaps.
 */
export function findGaps({ date, plans = [], sessions = [], exercises = [] }) {
  const categoryOf = new Map(exercises.map((x) => [x.id, x.category]));
  const missing = {}, expected = {};
  for (let ago = 2; ago >= 0; ago--) {
    const plan = plans
      .filter((p) => diffDays(date, p.date) === ago && p.skipReason !== 'rest' && (ago > 0 || p.status === 'skipped' || p.status === 'partial'))
      .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
      .pop();
    const done = sessions.filter((s) => isActualSession(s) && diffDays(date, s.date) === ago).map(coverage);
    for (const c of GAP_CATEGORIES) {
      const did = done.reduce((a, d) => a + (d[c] || 0), 0);
      const want = (plan?.items || [])
        .filter((i) => i.phase === 'main' && categoryOf.get(i.exerciseId) === c)
        .reduce((a, i) => a + i.targetDurationSeconds, 0);
      missing[c] = Math.max(0, (missing[c] || 0) * 0.5 - did) + Math.max(0, want - did);
      expected[c] = (expected[c] || 0) * 0.5 + want;
    }
  }
  const gaps = {};
  for (const c of GAP_CATEGORIES) {
    const ratio = expected[c] ? Math.min(1, missing[c] / expected[c]) : 0;
    if (missing[c] >= 60 && ratio >= 0.4) gaps[c] = ratio;
  }
  return gaps;
}
