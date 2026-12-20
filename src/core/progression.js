// Per-exercise progression. Pure: no storage, no clock, no UI.
//
// The rules are deliberately small and fixed:
//  - Each exercise has a LEVEL from MIN_LEVEL to MAX_LEVEL (0 = the library's starting target).
//  - Each level is worth +10% on the exercise's one progression lever:
//      'reps'     more repetitions in the same time slot (a higher pace)
//      'duration' a longer time slot
//      'none'     never progresses (warm-up, mobility, recovery)
//  - After an exercise, the person rates it Too easy / Suitable / Too hard.
//      Too easy (done in full) twice in a row -> level +1.
//      Suitable                               -> stay, and the "too easy" count starts again.
//      Too hard                               -> level -1 straight away (never below MIN_LEVEL).
//  - Only one demanding exercise (intensity 2 or 3) may go up per session, and none within
//    DEMANDING_COOLDOWN_DAYS of the last demanding increase. Light exercises are not limited.
//  - From level 3 the exercise counts as one difficulty step harder, and from level 4 as one
//    intensity step harder, so the recommendation engine's load rules see the real demand.

import { clampIntensity } from './load.js';
import { diffDays } from './dates.js';

export const FEEDBACK = ['too_easy', 'suitable', 'too_hard'];
export const FEEDBACK_LABELS = { too_easy: 'Too easy', suitable: 'Suitable', too_hard: 'Too hard' };
export const PROGRESSION_KINDS = ['reps', 'duration', 'none'];
export const PROGRESSION_KIND_LABELS = { reps: 'Repetitions', duration: 'Duration', none: 'No progression' };

export const MIN_LEVEL = -2;
export const MAX_LEVEL = 5;
export const LEVEL_STEP = 0.1; // +10% per level
export const EASY_RATINGS_TO_INCREASE = 2;
export const DEMANDING_COOLDOWN_DAYS = 3;
export const DIFFICULTY_FROM_LEVEL = 3;
export const INTENSITY_FROM_LEVEL = 4;

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const hasTag = (e, t) => Array.isArray(e && e.tags) && e.tags.includes(t);

/** Recovery, warm-up and cool-down exercises never progress, whatever else is stored. */
export function isMaintenance(ex) {
  return !!ex && (ex.category === 'recovery' || hasTag(ex, 'warmup') || hasTag(ex, 'cooldown'));
}

/** The progression lever for an exercise: an explicit valid choice, else reps if it has a rep target, else duration. */
export function progressionKind(ex) {
  if (!ex || isMaintenance(ex)) return 'none';
  if (PROGRESSION_KINDS.includes(ex.progressionKind)) return ex.progressionKind;
  return Number(ex.defaultRepetitions) > 0 ? 'reps' : 'duration';
}

export const canProgress = (ex) => progressionKind(ex) !== 'none';

export function levelOf(ex) {
  const n = Math.round(Number(ex && ex.progressionLevel));
  return Number.isFinite(n) ? clamp(n, MIN_LEVEL, MAX_LEVEL) : 0;
}

export const levelFactor = (level) => Math.round((1 + LEVEL_STEP * clamp(level, MIN_LEVEL, MAX_LEVEL)) * 100) / 100;

const isDemanding = (ex) => clampIntensity(ex.intensity) >= 2;

/**
 * The exercise as the engine should plan it. With `push: false` (a light, taper or recovery day)
 * a raised level is ignored, so progression never makes an easy day harder; a lowered level still applies.
 */
export function effectiveExercise(ex, { push = true } = {}) {
  const kind = progressionKind(ex);
  if (kind === 'none') return ex;
  const level = push ? levelOf(ex) : Math.min(levelOf(ex), 0);
  if (level === 0) return ex;
  const f = levelFactor(level);
  const out = { ...ex };
  if (kind === 'reps' && Number(ex.defaultRepetitions) > 0) out.defaultRepetitions = Math.max(1, Math.round(Number(ex.defaultRepetitions) * f));
  if (kind === 'duration') out.defaultDurationSeconds = Math.max(5, Math.round(Number(ex.defaultDurationSeconds) * f));
  if (level >= DIFFICULTY_FROM_LEVEL) out.difficulty = clamp((Math.round(Number(ex.difficulty)) || 1) + 1, 1, 3);
  if (level >= INTENSITY_FROM_LEVEL) out.intensity = clamp(clampIntensity(ex.intensity) + 1, 1, 3);
  return out;
}

/** Progression raises targets only on normal and easy days; light, taper and recovery days use the starting targets. An unknown mode (an older plan) counts as a push day. */
export const modeAllowsPush = (mode) => mode == null || mode === 'normal' || mode === 'easy';

/** Intensity used when recording load, so a progressed exercise is counted at the demand it really had. Pass `push: false` for a light, taper or recovery day. */
export const effectiveIntensity = (ex, { push = true } = {}) => clampIntensity(effectiveExercise(ex, { push }).intensity);

/** One plain sentence for the library and the session screens. */
export function describeProgression(ex) {
  const kind = progressionKind(ex);
  if (kind === 'none') return 'Warm-up, mobility and recovery exercises stay the same. They do not progress.';
  const level = levelOf(ex);
  const lever = kind === 'reps' ? 'repetitions' : 'time';
  const pct = Math.round(Math.abs(level) * LEVEL_STEP * 100);
  const state = level === 0 ? 'Level 0: the starting target.'
    : `Level ${level > 0 ? '+' : ''}${level}: ${pct}% ${level > 0 ? 'more' : 'fewer'} ${lever} than the starting target.`;
  const easy = Math.max(0, Math.round(Number(ex.easyStreak) || 0));
  if (level >= MAX_LEVEL) return `${state} This is the highest level.`;
  return `${state} ${easy > 0 ? `Rated too easy ${easy} of ${EASY_RATINGS_TO_INCREASE} times needed for the next level.` : `Two "Too easy" ratings in a row raise it one level.`}`;
}

/** The hint for the current level, if the exercise has hints. Level 1 shows the first one; later levels the next, then the last repeats. */
export function currentCue(ex) {
  const cues = Array.isArray(ex && ex.progressionCues) ? ex.progressionCues.filter((c) => typeof c === 'string' && c.trim()) : [];
  const level = levelOf(ex);
  if (!cues.length || level < 1 || progressionKind(ex) === 'none') return '';
  return cues[Math.min(level, cues.length) - 1];
}

/**
 * Applies one session's ratings to the library. Pure: returns what to store and what changed.
 * @param {object[]} exercises  library rows (with progression fields)
 * @param {{exerciseId:string,status:string,feedback:string|null}[]} entries  in session order
 * @param {string} date         the session date
 * @returns {{updates: {id:string, patch:object}[], results: {exerciseId:string, name:string, change:string, from:number, to:number}[]}}
 */
export function applyFeedback(exercises, entries, date) {
  const state = new Map(exercises.map((e) => [e.id, { ...e }]));
  const touched = new Set();
  const results = [];

  const demandingIncreaseBlocked = () => [...state.values()].some((e) => isDemanding(e) && e.lastIncreaseDate
    && diffDays(date, e.lastIncreaseDate) >= 0 && diffDays(date, e.lastIncreaseDate) < DEMANDING_COOLDOWN_DAYS);

  for (const entry of entries || []) {
    const ex = state.get(entry.exerciseId);
    if (!ex || !canProgress(ex) || !FEEDBACK.includes(entry.feedback)) continue;
    if (entry.status !== 'completed' && entry.status !== 'partial') continue;
    const from = levelOf(ex);
    let change = 'hold';

    if (entry.feedback === 'suitable') {
      ex.easyStreak = 0;
    } else if (entry.feedback === 'too_hard') {
      ex.easyStreak = 0;
      if (from > MIN_LEVEL) { ex.progressionLevel = from - 1; change = 'decrease'; }
    } else if (entry.status === 'completed') { // "too easy" only counts when the work was done in full
      ex.easyStreak = Math.min(EASY_RATINGS_TO_INCREASE, (Number(ex.easyStreak) || 0) + 1);
      if (ex.easyStreak >= EASY_RATINGS_TO_INCREASE) {
        if (from >= MAX_LEVEL) change = 'max';
        else if (isDemanding(ex) && demandingIncreaseBlocked()) change = 'waiting'; // keeps the streak; goes up at the next "Too easy"
        else { ex.progressionLevel = from + 1; ex.easyStreak = 0; ex.lastIncreaseDate = date; change = 'increase'; }
      }
    } else continue;

    touched.add(ex.id);
    results.push({ exerciseId: ex.id, name: ex.name, change, from, to: levelOf(ex) });
  }

  const updates = [...touched].map((id) => {
    const e = state.get(id);
    return { id, patch: { progressionLevel: levelOf(e), easyStreak: Math.max(0, Math.round(Number(e.easyStreak) || 0)), lastIncreaseDate: e.lastIncreaseDate || null } };
  });
  return { updates, results };
}

const CHANGE_TEXT = {
  increase: (r) => `${r.name}: up to level ${r.to > 0 ? '+' : ''}${r.to}`,
  decrease: (r) => `${r.name}: eased to level ${r.to > 0 ? '+' : ''}${r.to}`,
  waiting: (r) => `${r.name}: ready to go up, waiting for a rest from other increases`,
  max: (r) => `${r.name}: already at the highest level`,
};

/** Short lines for the end-of-session message; unchanged exercises are not listed. */
export const summarizeProgression = (results) => (results || []).filter((r) => CHANGE_TEXT[r.change]).map((r) => CHANGE_TEXT[r.change](r));
