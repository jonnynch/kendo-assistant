// Pure helpers for turning plans into actual training records and summarising them.

import { INTENSITY_WEIGHT } from './constants.js';
import { clampIntensity, isActualSession } from './load.js';
import { FEEDBACK, effectiveIntensity, modeAllowsPush } from './progression.js';

/**
 * The intensity the item was prescribed at: the snapshot taken when the plan was built, else (older
 * plans) recomputed with the same push rule the engine used for the plan's mode.
 */
function snapshotIntensity(item, ex, mode) {
  const n = Number(item.intensity);
  if (Number.isInteger(n) && n >= 1 && n <= 3) return n;
  return ex ? effectiveIntensity(ex, { push: modeAllowsPush(mode) }) : 2;
}

/**
 * Snapshot each plan item as a session exercise so later library edits never change history.
 * @param {object[]} items       plan items (with `id`, `exerciseId`, `order`)
 * @param {object[]} results     [{ planExerciseId, status, actualDurationSeconds, actualRepetitions, notes }]
 * @param {Map<string, object>} exercisesById
 * @param {{mode?: string|null}} [opts]  the plan's recommendation mode, used only for items saved before
 *                                       intensity was snapshotted on the plan
 */
export function buildSessionExercises(items, results, exercisesById, { mode = null } = {}) {
  const byItem = new Map((results || []).map((r) => [r.planExerciseId, r]));
  return items.map((item, i) => {
    const ex = exercisesById.get(item.exerciseId) || item.exercise || null;
    const r = byItem.get(item.id) || {};
    const status = ['completed', 'partial', 'skipped'].includes(r.status) ? r.status : 'skipped';
    return {
      exerciseId: ex ? ex.id : item.exerciseId || null,
      exerciseNameSnapshot: ex ? ex.name : 'Unknown exercise',
      categorySnapshot: ex ? ex.category : 'conditioning',
      intensitySnapshot: snapshotIntensity(item, ex, mode),
      order: i,
      status,
      actualDurationSeconds: status === 'skipped' ? 0 : Math.max(0, Math.round(Number(r.actualDurationSeconds) || 0)),
      actualRepetitions: status === 'skipped' || r.actualRepetitions == null ? null : Math.max(0, Math.round(Number(r.actualRepetitions) || 0)),
      feedback: status !== 'skipped' && FEEDBACK.includes(r.feedback) ? r.feedback : null,
      notes: typeof r.notes === 'string' ? r.notes : '',
    };
  });
}

/** 'none' when nothing was done (counts as skipped), otherwise completed or partial. */
export function deriveSessionStatus(sessionExercises) {
  const done = sessionExercises.filter((e) => e.status === 'completed').length;
  const partial = sessionExercises.filter((e) => e.status === 'partial').length;
  if (done + partial === 0) return 'none';
  return done === sessionExercises.length ? 'completed' : 'partial';
}

/** Duration-weighted average intensity of what was actually done, rounded to 1-3. */
export function deriveSessionIntensity(sessionExercises) {
  let w = 0, total = 0;
  for (const e of sessionExercises) {
    if (e.status === 'skipped') continue;
    const sec = e.actualDurationSeconds > 0 ? e.actualDurationSeconds : 60;
    w += sec;
    total += sec * clampIntensity(e.intensitySnapshot);
  }
  return w ? clampIntensity(total / w) : 2;
}

/** Statistics over actual training only. Planned or skipped records are never passed in or counted. */
export function summarizeActual(sessions, { from = null, to = null } = {}) {
  const out = { count: 0, totalSeconds: 0, home: { count: 0, seconds: 0 }, dojo: { count: 0, seconds: 0 }, load: 0 };
  for (const s of sessions) {
    if (!isActualSession(s)) continue;
    if (from && s.date < from) continue;
    if (to && s.date > to) continue;
    const secs = Number(s.actualDurationSeconds) || 0;
    out.count++;
    out.totalSeconds += secs;
    const bucket = s.sessionType === 'dojo' ? out.dojo : out.home;
    bucket.count++;
    bucket.seconds += secs;
    out.load += (secs / 60) * INTENSITY_WEIGHT[clampIntensity(s.intensity)];
  }
  return out;
}
