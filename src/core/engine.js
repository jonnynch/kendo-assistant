// Deterministic, rule-based recommendation engine. Pure: no storage, no clock, no UI.
// Same input always yields the same output. `variant` is the only source of variety.

import { CATEGORIES, CATEGORY_LABELS, DOJO_TYPE_LABELS, EQUIPMENT_LABELS } from './constants.js';
import { addDays, diffDays, isISODate, toDayNumber } from './dates.js';
import { coverage, findGaps } from './gaps.js';
import { exerciseIsCompatible, getEffectiveEquipment } from './equipment.js';
import { clampIntensity, DEMANDING_PLANNED_LOAD, fatigueScore, isActualSession, isDemandingPlanned, sessionLoad } from './load.js';
import { effectiveExercise, modeAllowsPush } from './progression.js';

export const MIN_MINUTES = 5;
export const MAX_MINUTES = 180;
export const DEFAULT_MINUTES = 20;
export const THRESHOLDS = { recovery: 80, easy: 40 }; // fatigue score cut-offs
export const MIN_HISTORY_SESSIONS = 3; // actual sessions in the last 28 days

const MODES = {
  normal: { maxIntensity: 3, weights: { footwork: 0.3, technique: 0.3, conditioning: 0.3, recovery: 0.1 } },
  easy: { maxIntensity: 2, weights: { footwork: 0.35, technique: 0.35, conditioning: 0.1, recovery: 0.2 } },
  taper: { maxIntensity: 2, maxConditioningIntensity: 1, weights: { footwork: 0.4, technique: 0.3, conditioning: 0.05, recovery: 0.25 } },
  light: { maxIntensity: 1, weights: { footwork: 0.35, technique: 0.2, conditioning: 0, recovery: 0.45 }, maxMinutes: 20 },
  recovery: { maxIntensity: 1, weights: { footwork: 0.2, technique: 0.15, conditioning: 0.05, recovery: 0.6 } },
};

const OBJECTIVES = {
  normal: 'Balanced footwork, technique and conditioning',
  beginner: 'Build fundamentals: footwork and basic suburi',
  easy: 'Steady footwork and technique at moderate intensity',
  taper: 'Stay sharp and loose ahead of tomorrow\'s keiko',
  light: 'Light preparation before today\'s keiko',
  recovery: 'Recovery and mobility',
};

const SAFETY_NOTES = [
  'Warm up first and stop if you feel sharp or unusual pain.',
  'This is general training guidance, not medical advice. Adjust anything that does not feel right.',
];

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const round15 = (n) => Math.round(n / 15) * 15;
const intensityOf = (e) => clampIntensity(e.intensity);
const difficultyOf = (e) => clamp(Math.round(Number(e.difficulty)) || 1, 1, 3);
const defaultSeconds = (e) => (Number(e.defaultDurationSeconds) > 0 ? Number(e.defaultDurationSeconds) : 120);
const hasTag = (e, t) => Array.isArray(e.tags) && e.tags.includes(t);

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h;
}

function roundReps(n) {
  return n < 20 ? Math.max(1, Math.round(n)) : Math.round(n / 5) * 5;
}

function chooseMode({ fatigue, dojoDone, plannedToday, demandingTomorrow }) {
  if (fatigue >= THRESHOLDS.recovery) return 'recovery';
  if (plannedToday || dojoDone) return 'light';
  if (demandingTomorrow) return 'taper';
  if (fatigue >= THRESHOLDS.easy) return 'easy';
  return 'normal';
}

function recentUsage(sessions, date) {
  const uses = new Map(); // exerciseId -> [days ago]
  const catSeconds = {};
  for (const s of sessions) {
    const ago = diffDays(date, s.date);
    if (ago < 0 || ago > 4) continue;
    for (const [c, sec] of Object.entries(coverage(s))) catSeconds[c] = (catSeconds[c] || 0) + sec;
    for (const ex of s.exercises || []) {
      if (ex.status === 'skipped') continue;
      if (ex.exerciseId) {
        if (!uses.has(ex.exerciseId)) uses.set(ex.exerciseId, []);
        uses.get(ex.exerciseId).push(ago);
      }
    }
  }
  return { uses, catSeconds };
}

/** Nudge category weights toward whatever was under-trained recently. */
function balanceWeights(base, catSeconds) {
  const total = CATEGORIES.reduce((a, c) => a + (catSeconds[c] || 0), 0);
  const out = {};
  for (const c of CATEGORIES) {
    if (base[c] <= 0) { out[c] = 0; continue; }
    const share = total >= 300 ? (catSeconds[c] || 0) / total : base[c];
    out[c] = base[c] * clamp(1 + (base[c] - share) * 1.5, 0.6, 1.6);
  }
  const sum = CATEGORIES.reduce((a, c) => a + out[c], 0) || 1;
  for (const c of CATEGORIES) out[c] /= sum;
  return out;
}

function makeItem(ex, seconds, phase) {
  const def = defaultSeconds(ex);
  const reps = Number(ex.defaultRepetitions) > 0 ? roundReps((Number(ex.defaultRepetitions) * seconds) / def) : null;
  return {
    exerciseId: ex.id,
    name: ex.name,
    category: ex.category,
    phase,
    targetDurationSeconds: seconds,
    targetRepetitions: reps,
    intensity: intensityOf(ex), // `ex` is already the effective exercise for the day, so this is the demand actually prescribed
    notes: '',
  };
}

function describeEquipment(list) {
  return list.map((e) => EQUIPMENT_LABELS[e] || e).join(', ');
}

/**
 * @param {object} input
 * @param {string} input.date                      'YYYY-MM-DD'
 * @param {number} [input.availableMinutes]        free-form minutes (clamped to 5-180)
 * @param {object[]} input.exercises               exercise library
 * @param {object[]} [input.sessions]              actual sessions, optionally with `.exercises`
 * @param {object[]} [input.plannedSessions]       planned dojo sessions
 * @param {object[]} [input.plans]                 past daily plans with `.items`, used to find gaps
 * @param {string[]} [input.defaultEquipment]
 * @param {object[]} [input.overrides]             temporary equipment overrides
 * @param {number} [input.variant]                 integer; changes tie-breaking to regenerate
 */
export function recommend(input) {
  const date = input?.date;
  if (!isISODate(date)) throw new RangeError('recommend: date must be YYYY-MM-DD');

  const requested = Number(input.availableMinutes);
  const minutes = clamp(Math.round(Number.isFinite(requested) && requested > 0 ? requested : DEFAULT_MINUTES), MIN_MINUTES, MAX_MINUTES);
  const variant = Number.isInteger(input.variant) ? input.variant : 0;

  const sessions = (input.sessions || []).filter(isActualSession);
  // Only still-'planned' sessions influence recommendations. Completed ones are represented by
  // their actual session; cancelled and rescheduled ones are ignored; past unresolved ones too.
  const planned = (input.plannedSessions || []).filter((p) => p && p.status === 'planned');

  const equipInfo = getEffectiveEquipment(date, input.defaultEquipment, input.overrides || []);
  const equipment = equipInfo.equipment;

  const tomorrow = addDays(date, 1);
  const byTime = (a, b) => String(a.startTime || '').localeCompare(String(b.startTime || '')) || String(a.id).localeCompare(String(b.id));
  const plannedToday = planned.filter((p) => p.date === date).sort(byTime)[0] || null;
  const demandingTomorrow = planned.filter((p) => p.date === tomorrow && isDemandingPlanned(p)).sort(byTime)[0] || null;

  const fatigue = fatigueScore(sessions, date);
  const recentCount = sessions.filter((s) => {
    const ago = diffDays(date, s.date);
    return ago >= 0 && ago < 28;
  }).length;
  const beginner = recentCount < MIN_HISTORY_SESSIONS;

  const dojoDone = sessions.some((s) => s.sessionType === 'dojo' && s.date === date);
  const mode = chooseMode({ fatigue, dojoDone, plannedToday, demandingTomorrow });
  const cfg = MODES[mode];

  // Conditioning stays light on the day before a demanding dojo session (taper) and on the day
  // after one that was actually done, so leg and core work never piles onto keiko.
  const afterDemandingDojo = sessions.some((s) => s.sessionType === 'dojo' && diffDays(date, s.date) >= 0 && diffDays(date, s.date) <= 1 && sessionLoad(s) >= DEMANDING_PLANNED_LOAD);
  const conditioningCap = Math.min(cfg.maxConditioningIntensity || 3, afterDemandingDojo ? 1 : 3);

  // Progression raises targets only on normal and easy days; light, taper and recovery days use the starting targets.
  const push = modeAllowsPush(mode);
  const library = (input.exercises || []).map((e) => (e ? effectiveExercise(e, { push }) : e));

  // ---- time budget ----
  const cappedMinutes = cfg.maxMinutes ? Math.min(minutes, cfg.maxMinutes) : minutes;
  const totalSec = cappedMinutes * 60;
  const warmSec = clamp(round15(totalSec * 0.15), 60, 300);
  const coolSec = clamp(round15(totalSec * 0.12), 60, 240);
  const mainSec = Math.max(60, totalSec - warmSec - coolSec);

  // ---- candidate pool ----
  const { uses, catSeconds } = recentUsage(sessions, date);
  const seed = toDayNumber(date) + variant * 7;
  const scoreOf = (ex) => {
    let s = ((hash(ex.id) + seed) % 10) / 10; // deterministic rotation keyed on the absolute date number
    for (const ago of uses.get(ex.id) || []) s -= (intensityOf(ex) >= 3 ? 3 : 1.2) / (1 + ago);
    return s;
  };
  const rank = (list) => [...list].sort((a, b) => scoreOf(b) - scoreOf(a) || String(a.id).localeCompare(String(b.id)));

  const active = library.filter((e) => e && e.isActive !== false && exerciseIsCompatible(e, equipment));
  const justDidHard = (e) => intensityOf(e) >= 3 && (uses.get(e.id) || []).some((ago) => ago <= 1);
  const buildPool = (maxDifficulty) =>
    active.filter((e) => intensityOf(e) <= cfg.maxIntensity && difficultyOf(e) <= maxDifficulty && !justDidHard(e)
      && (e.category !== 'conditioning' || intensityOf(e) <= conditioningCap));

  let pool = buildPool(beginner ? 1 : 3);
  if (beginner && pool.filter((e) => e.category !== 'recovery').length < 2) pool = buildPool(3);
  let fallbackUsed = false;
  if (!pool.length && active.length) {
    const lowest = Math.min(...active.map(intensityOf));
    pool = active.filter((e) => intensityOf(e) === lowest);
    fallbackUsed = true;
  }

  // ---- warm-up and cool-down ----
  const warmCands = rank(pool.filter((e) => e.category === 'recovery' && hasTag(e, 'warmup')));
  const warmUps = warmCands.slice(0, warmSec >= 240 ? 2 : 1);
  const coolCands = rank(pool.filter((e) => e.category === 'recovery' && hasTag(e, 'cooldown') && !warmUps.includes(e)));
  const coolDowns = coolCands.slice(0, 1);
  const reserved = new Set([...warmUps, ...coolDowns]);

  // ---- main block ----
  const weights = balanceWeights(cfg.weights, catSeconds);
  // Training gaps shift time between categories on normal and easy days only. Total time and
  // intensity limits are unchanged, so catching up never makes the session harder.
  const gapped = [];
  if (mode === 'normal' || mode === 'easy') {
    const gaps = findGaps({ date, plans: input.plans, sessions, exercises: input.exercises });
    for (const [c, ratio] of Object.entries(gaps)) {
      if (c === 'conditioning' && afterDemandingDojo) continue;
      weights[c] = Math.min(weights[c] * (1 + 0.5 * ratio), Math.max(weights[c], 0.45));
      gapped.push(c);
    }
    const sum = CATEGORIES.reduce((a, c) => a + weights[c], 0);
    for (const c of CATEGORIES) weights[c] /= sum;
  }
  const byCat = {};
  for (const c of CATEGORIES) byCat[c] = rank(pool.filter((e) => e.category === c && !reserved.has(e)));
  const alloc = {}, used = {};
  for (const c of CATEGORIES) { alloc[c] = mainSec * weights[c]; used[c] = 0; }

  const picked = [];
  let sum = 0;
  const take = (list) => {
    const room = Math.max((mainSec - sum) * 1.5, 120);
    const i = list.findIndex((e) => defaultSeconds(e) <= room);
    return i < 0 ? null : list.splice(i, 1)[0];
  };
  while (sum < mainSec) {
    let best = null, bestGap = -Infinity;
    for (const c of CATEGORIES) {
      if (alloc[c] <= 0 || !byCat[c].length) continue;
      const gap = alloc[c] - used[c];
      if (gap > bestGap) { best = c; bestGap = gap; }
    }
    if (!best) break;
    const ex = take(byCat[best]);
    if (!ex) { byCat[best].length = 0; continue; }
    picked.push(ex);
    used[best] += defaultSeconds(ex);
    sum += defaultSeconds(ex);
  }
  if (sum < mainSec * 0.85) {
    // Top up from any remaining allowed exercise, including zero-weight categories.
    for (const ex of rank(CATEGORIES.flatMap((c) => byCat[c]))) {
      if (sum >= mainSec * 0.9) break;
      if (defaultSeconds(ex) > Math.max((mainSec - sum) * 1.5, 120)) continue;
      picked.push(ex);
      sum += defaultSeconds(ex);
    }
  }
  picked.sort((a, b) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category)); // stable

  // ---- build items, scaled to the time budget ----
  const factor = sum > 0 ? clamp(mainSec / sum, 0.5, 2) : 1;
  const warmItems = warmUps.map((ex) => makeItem(ex, Math.max(30, round15(warmSec / warmUps.length)), 'warmup'));
  const coolItems = coolDowns.map((ex) => makeItem(ex, Math.max(30, round15(coolSec / coolDowns.length)), 'cooldown'));
  const mainItems = picked.map((ex) => makeItem(ex, Math.max(30, round15(defaultSeconds(ex) * factor)), 'main'));

  const total = () => [...warmItems, ...mainItems, ...coolItems].reduce((a, i) => a + i.targetDurationSeconds, 0);
  if (mainItems.length) {
    const diff = round15(totalSec - total());
    const biggest = mainItems.reduce((a, b) => (b.targetDurationSeconds > a.targetDurationSeconds ? b : a));
    if (diff !== 0 && biggest.targetDurationSeconds + diff >= 30) {
      const ex = picked[mainItems.indexOf(biggest)];
      const adjusted = makeItem(ex, biggest.targetDurationSeconds + diff, 'main');
      Object.assign(biggest, adjusted);
    }
  }

  const items = [...warmItems, ...mainItems, ...coolItems].map((it, order) => ({ ...it, order }));
  const estimatedDurationSeconds = items.reduce((a, i) => a + i.targetDurationSeconds, 0);

  // ---- explanation ----
  const parts = [];
  if (mode === 'recovery') parts.push('Recent training load is high, so today is a recovery and mobility session with light movement only.');
  else if (mode === 'light' && !plannedToday) parts.push('You have already trained at the dojo today, so anything more is short and light.');
  else if (mode === 'light') {
    const label = DOJO_TYPE_LABELS[plannedToday.sessionType] || 'dojo session';
    parts.push(`A ${label.toLowerCase()} is planned for today${plannedToday.startTime ? ` at ${plannedToday.startTime}` : ''}, so this is a short, light session to prepare without tiring you out.`);
    if (minutes > cfg.maxMinutes) parts.push(`It is capped at ${cfg.maxMinutes} minutes.`);
  } else if (mode === 'taper') parts.push('A demanding dojo session is planned for tomorrow, so today keeps the intensity moderate and adds extra mobility.');
  else if (mode === 'easy') parts.push('Recent training has been fairly demanding, so intensity is kept moderate today.');
  else parts.push('Recent training load is manageable, so this is a balanced session across footwork, technique and conditioning.');
  if (afterDemandingDojo && mode !== 'recovery' && mode !== 'light') parts.push('You trained hard at the dojo recently, so conditioning is kept light today.');
  if (gapped.length) parts.push(`Recent ${gapped.map((c) => CATEGORY_LABELS[c].toLowerCase()).join(' and ')} was left unfinished, so it gets a little more of today's time.`);
  if (beginner) parts.push('There is little recent training history, so the exercises are beginner-friendly.');

  const eqText = describeEquipment(equipment);
  if (equipInfo.override) {
    const until = equipInfo.override.endDate ? ` until ${equipInfo.override.endDate}` : '';
    parts.push(`Equipment: ${eqText} (temporary override${until}).`);
  } else parts.push(`Equipment: ${eqText}.`);
  if (!equipment.includes('shinai')) parts.push('Shinai exercises are replaced with empty-hand alternatives.');
  if (fallbackUsed) parts.push('Few exercises matched today\'s limits, so the lightest available exercises were used.');
  if (!items.length) parts.push('No active exercises match your equipment. Enable or add exercises in the library.');
  else if (!warmItems.length || !coolItems.length) parts.push('Add a mobility exercise tagged as warm-up or cool-down to include guidance for both.');
  else parts.push(`Fitted to about ${Math.round(estimatedDurationSeconds / 60)} minutes with a warm-up and cool-down.`);

  return {
    date,
    availableMinutes: minutes,
    targetSeconds: totalSec,
    estimatedDurationSeconds,
    objective: mode === 'normal' && beginner ? OBJECTIVES.beginner : OBJECTIVES[mode],
    reason: parts.join(' '),
    notes: SAFETY_NOTES,
    equipment,
    equipmentSource: equipInfo.source,
    override: equipInfo.override ? { id: equipInfo.override.id, startDate: equipInfo.override.startDate, endDate: equipInfo.override.endDate || null } : null,
    items,
    meta: {
      mode,
      beginner,
      fatigue: Math.round(fatigue * 10) / 10,
      maxIntensity: cfg.maxIntensity,
      conditioningCap,
      progressionApplied: push,
      plannedTodayId: plannedToday ? plannedToday.id : null,
      plannedTomorrowId: demandingTomorrow ? demandingTomorrow.id : null,
      variant,
    },
  };
}
