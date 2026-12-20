import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recommend } from '../src/core/engine.js';
import { addDays } from '../src/core/dates.js';
import { CATEGORIES } from '../src/core/constants.js';
import {
  ALL, DATE, EXERCISES, baseInput, exById, itemExercises, meanIntensity, planned, seconds, session, steadyHistory,
} from './helpers.js';

const withinBudget = (rec, minutes) => {
  const target = minutes * 60;
  return Math.abs(rec.estimatedDurationSeconds - target) <= Math.max(90, target * 0.12);
};

test('empty history produces a valid, beginner-friendly session', () => {
  const rec = recommend(baseInput({ sessions: [] }));
  assert.ok(rec.items.length >= 5);
  assert.ok(rec.items.some((i) => i.phase === 'warmup'));
  assert.ok(rec.items.some((i) => i.phase === 'cooldown'));
  assert.ok(new Set(rec.items.map((i) => i.category)).size >= 3);
  assert.equal(rec.meta.beginner, true);
  assert.ok(itemExercises(rec).every((e) => e.difficulty === 1), 'beginner sessions use only beginner exercises');
  assert.ok(rec.reason.length > 20 && rec.objective.length > 0);
  assert.ok(rec.items.every((i, idx) => i.order === idx));
});

test('requested duration is respected for free-form minutes', () => {
  for (const minutes of [10, 12, 20, 25, 30, 45]) {
    const rec = recommend(baseInput({ availableMinutes: minutes }));
    assert.ok(withinBudget(rec, minutes), `${minutes} min -> ${rec.estimatedDurationSeconds}s`);
  }
  const history = steadyHistory();
  for (const minutes of [7, 17, 33, 60, 90]) {
    const rec = recommend(baseInput({ availableMinutes: minutes, sessions: history }));
    assert.ok(withinBudget(rec, minutes), `${minutes} min (with history) -> ${rec.estimatedDurationSeconds}s`);
  }
});

test('out-of-range minutes are clamped, never rejected', () => {
  assert.equal(recommend(baseInput({ availableMinutes: 1 })).availableMinutes, 5);
  assert.equal(recommend(baseInput({ availableMinutes: 9999 })).availableMinutes, 180);
  assert.equal(recommend(baseInput({ availableMinutes: undefined })).availableMinutes, 20);
});

test('inactive exercises are never selected', () => {
  const disabled = new Set(EXERCISES.filter((e) => e.category === 'footwork').map((e) => e.id));
  disabled.add('ex-squats');
  const exercises = EXERCISES.map((e) => ({ ...e, isActive: !disabled.has(e.id) }));
  for (let variant = 0; variant < 6; variant++) {
    const rec = recommend(baseInput({ exercises, variant, sessions: steadyHistory() }));
    assert.ok(rec.items.length > 0);
    assert.ok(rec.items.every((i) => !disabled.has(i.exerciseId)));
  }
});

test('equipment restrictions are respected', () => {
  const noFitness = recommend(baseInput({ defaultEquipment: ['bodyweight', 'shinai'], sessions: steadyHistory() }));
  assert.ok(itemExercises(noFitness).every((e) => !e.equipment.includes('fitness')));
  assert.ok(itemExercises(noFitness).some((e) => e.equipment.includes('shinai')));
  assert.deepEqual(noFitness.equipment, ['bodyweight', 'shinai']);
});

test('bodyweight-only mode still produces a useful session with alternatives', () => {
  for (const minutes of [10, 30, 60]) {
    const rec = recommend(baseInput({ availableMinutes: minutes, defaultEquipment: ['bodyweight'], sessions: steadyHistory() }));
    assert.ok(rec.items.length >= 3, `${minutes} min produced ${rec.items.length} items`);
    assert.ok(itemExercises(rec).every((e) => e.equipment.every((q) => q === 'bodyweight')));
    assert.ok(withinBudget(rec, minutes));
  }
  const rec = recommend(baseInput({ defaultEquipment: ['bodyweight'], sessions: steadyHistory() }));
  const categories = new Set(rec.items.map((i) => i.category));
  assert.ok(categories.has('footwork') && categories.has('technique') && categories.has('conditioning'));
  assert.ok(itemExercises(rec).some((e) => e.category === 'technique' && e.id.match(/empty|shadow/)), 'empty-hand technique replaces shinai work');
  assert.match(rec.reason, /empty-hand/i);
});

test('an empty equipment list still means bodyweight', () => {
  const rec = recommend(baseInput({ defaultEquipment: [] }));
  assert.deepEqual(rec.equipment, ['bodyweight']);
  assert.ok(rec.items.length > 0);
});

test('recent demanding training lowers today\'s intensity', () => {
  const baseline = recommend(baseInput({ sessions: steadyHistory() }));
  const hard = [session({ daysAgo: 1, minutes: 60, intensity: 3 }), ...steadyHistory()];
  const after = recommend(baseInput({ sessions: hard }));
  assert.equal(baseline.meta.mode, 'normal');
  assert.notEqual(after.meta.mode, 'normal');
  assert.ok(itemExercises(after).every((e) => e.intensity <= 2));
  assert.ok(meanIntensity(after) < meanIntensity(baseline));
});

test('an intensity-3 exercise just performed is not repeated the next day', () => {
  const exercises = steadyHistory();
  const done = [session({
    daysAgo: 1, minutes: 5, intensity: 1,
    exercises: [{ exerciseId: 'ex-haya-suburi', status: 'completed', categorySnapshot: 'technique', actualDurationSeconds: 180 }],
  }), ...exercises];
  for (let variant = 0; variant < 5; variant++) {
    const rec = recommend(baseInput({ sessions: done, variant }));
    assert.ok(rec.items.every((i) => i.exerciseId !== 'ex-haya-suburi'));
  }
});

test('planned dojo training influences recommendations', () => {
  const history = steadyHistory();
  const baseline = recommend(baseInput({ sessions: history }));
  const today = recommend(baseInput({ sessions: history, plannedSessions: [planned({ daysAhead: 0 })] }));
  const tomorrow = recommend(baseInput({ sessions: history, plannedSessions: [planned({ daysAhead: 1, minutes: 90, intensity: 3 })] }));
  assert.equal(baseline.meta.mode, 'normal');
  assert.equal(today.meta.mode, 'light');
  assert.equal(tomorrow.meta.mode, 'taper');
});

test('a dojo session planned later today gives a lighter, shorter home session', () => {
  const history = steadyHistory();
  const baseline = recommend(baseInput({ availableMinutes: 45, sessions: history }));
  const light = recommend(baseInput({ availableMinutes: 45, sessions: history, plannedSessions: [planned({ startTime: '19:30', minutes: 90, intensity: 3 })] }));
  assert.ok(itemExercises(light).every((e) => e.intensity === 1));
  assert.ok(meanIntensity(light) < meanIntensity(baseline));
  assert.ok(light.estimatedDurationSeconds <= 20 * 60 + 90, 'capped near 20 minutes');
  assert.ok(light.estimatedDurationSeconds < baseline.estimatedDurationSeconds);
  assert.match(light.reason, /planned for today at 19:30/);
});

test('a demanding dojo session tomorrow tempers today; a light one does not', () => {
  const history = steadyHistory();
  const baseline = recommend(baseInput({ availableMinutes: 40, sessions: history }));
  const demanding = recommend(baseInput({ availableMinutes: 40, sessions: history, plannedSessions: [planned({ daysAhead: 1, minutes: 90, intensity: 2 })] }));
  const gentle = recommend(baseInput({ availableMinutes: 40, sessions: history, plannedSessions: [planned({ daysAhead: 1, minutes: 30, intensity: 1 })] }));
  assert.equal(demanding.meta.mode, 'taper');
  assert.ok(itemExercises(demanding).every((e) => e.intensity <= 2));
  const conditioning = (r) => seconds(r, (i) => i.category === 'conditioning') / r.estimatedDurationSeconds;
  assert.ok(conditioning(demanding) < conditioning(baseline));
  assert.equal(gentle.meta.mode, 'normal');
  assert.match(demanding.reason, /tomorrow/);
});

test('cancelled, rescheduled and past unresolved dojo sessions are ignored', () => {
  const history = steadyHistory();
  const reference = recommend(baseInput({ sessions: history }));
  const ignored = [
    planned({ daysAhead: 0, status: 'cancelled', intensity: 3 }),
    planned({ daysAhead: 1, status: 'cancelled', minutes: 120, intensity: 3 }),
    planned({ daysAhead: 1, status: 'rescheduled', minutes: 120, intensity: 3 }),
    planned({ daysAhead: -2, status: 'planned', minutes: 120, intensity: 3 }),
  ];
  const rec = recommend(baseInput({ sessions: history, plannedSessions: ignored }));
  assert.deepEqual(rec, reference);
});

test('completed dojo sessions are not double counted', () => {
  const dojo = session({ daysAgo: 1, minutes: 90, intensity: 2, type: 'dojo', id: 'actual-1' });
  const onlyActual = recommend(baseInput({ sessions: [dojo, ...steadyHistory()] }));
  const withCompletedPlan = recommend(baseInput({
    sessions: [dojo, ...steadyHistory()],
    plannedSessions: [planned({ daysAhead: -1, minutes: 90, intensity: 2, status: 'completed', id: 'plan-1' })],
  }));
  assert.deepEqual(withCompletedPlan, onlyActual);
  assert.equal(onlyActual.meta.fatigue, Math.round(90 * 1 * 0.6 * 10) / 10 + 0 + fatigueOf(steadyHistory()));
});

function fatigueOf(sessions) {
  return Math.round(sessions.reduce((a, s) => a + (s.actualDurationSeconds / 60) * 0.5 * Math.pow(0.6, Math.round((Date.parse(DATE) - Date.parse(s.date)) / 86400000)), 0) * 10) / 10;
}

test('completing a planned dojo session replaces its planned influence with actual history', () => {
  const history = steadyHistory();
  const before = recommend(baseInput({ sessions: history, plannedSessions: [planned({ minutes: 90, intensity: 3, id: 'd1' })] }));
  const dojo = session({ minutes: 90, intensity: 3, type: 'dojo' });
  const after = recommend(baseInput({
    sessions: [dojo, ...history],
    plannedSessions: [planned({ minutes: 90, intensity: 3, status: 'completed', id: 'd1' })],
  }));
  assert.equal(before.meta.mode, 'light');
  assert.equal(after.meta.mode, 'recovery');
  assert.equal(after.meta.plannedTodayId, null);
});

test('recovery and mobility sessions can be recommended', () => {
  const rec = recommend(baseInput({ availableMinutes: 25, sessions: [session({ daysAgo: 1, minutes: 90, intensity: 3, type: 'dojo' }), ...steadyHistory()] }));
  assert.equal(rec.meta.mode, 'recovery');
  assert.ok(itemExercises(rec).every((e) => e.intensity === 1));
  const recoverySeconds = seconds(rec, (i) => i.category === 'recovery');
  assert.ok(recoverySeconds / rec.estimatedDurationSeconds >= 0.5, 'mostly mobility');
  assert.match(rec.objective, /recovery/i);
});

test('every category can appear and balance shifts toward under-trained categories', () => {
  const rec = recommend(baseInput({ availableMinutes: 60, sessions: steadyHistory() }));
  for (const c of CATEGORIES) assert.ok(rec.items.some((i) => i.category === c), `missing ${c}`);
  const onlyFootwork = [session({
    daysAgo: 1, minutes: 20, intensity: 1,
    exercises: [{ exerciseId: 'ex-okuri-ashi', status: 'completed', categorySnapshot: 'footwork', actualDurationSeconds: 1200 }],
  }), ...steadyHistory()];
  const shifted = recommend(baseInput({ availableMinutes: 40, sessions: onlyFootwork }));
  const plain = recommend(baseInput({ availableMinutes: 40, sessions: steadyHistory() }));
  const share = (r) => seconds(r, (i) => i.category === 'footwork') / r.estimatedDurationSeconds;
  assert.ok(share(shifted) <= share(plain));
});

test('no fixed weekday assumptions: shifting the whole scenario by any number of days gives the same plan shape', () => {
  const scenario = (start) => baseInput({
    date: start,
    sessions: [session({ date: start, daysAgo: 1, minutes: 75, intensity: 2, type: 'dojo' }), ...steadyHistory(start)],
    plannedSessions: [planned({ date: start, daysAhead: 1, minutes: 80, intensity: 3 })],
  });
  const reference = recommend(scenario('2026-12-19'));
  for (let shift = 1; shift <= 14; shift++) {
    const rec = recommend(scenario(addDays('2026-12-19', shift)));
    assert.equal(rec.meta.mode, reference.meta.mode);
    assert.equal(rec.objective, reference.objective);
    assert.equal(rec.meta.fatigue, reference.meta.fatigue);
  }
  const files = readdirSync(new URL('../src/core/', import.meta.url)).filter((f) => f.endsWith('.js'));
  for (const f of files) {
    const text = readFileSync(new URL(`../src/core/${f}`, import.meta.url), 'utf8');
    assert.doesNotMatch(text, /getDay|getUTCDay|weekday|monday|tuesday|wednesday|thursday|friday|saturday|sunday/i, `${f} must not depend on weekdays`);
  }
});

test('recommendations are deterministic, and variants provide alternatives', () => {
  const input = baseInput({ sessions: steadyHistory() });
  const frozen = JSON.stringify(input);
  assert.deepEqual(recommend(input), recommend(input));
  assert.equal(JSON.stringify(input), frozen, 'input is not mutated');
  const base = recommend(input).items.map((i) => i.exerciseId).join();
  const others = [1, 2, 3, 4, 5].map((variant) => recommend({ ...input, variant }).items.map((i) => i.exerciseId).join());
  assert.ok(others.some((o) => o !== base), 'at least one variant differs');
});

test('an empty or fully disabled library does not throw', () => {
  const none = recommend(baseInput({ exercises: EXERCISES.map((e) => ({ ...e, isActive: false })) }));
  assert.deepEqual(none.items, []);
  assert.match(none.reason, /No active exercises/);
  assert.deepEqual(recommend(baseInput({ exercises: [] })).items, []);
});

test('invalid dates are rejected', () => {
  assert.throws(() => recommend(baseInput({ date: '19/12/2026' })), RangeError);
  assert.ok(ALL.length === 3 && exById('ex-okuri-ashi'));
});

// ---- the plan snapshots the intensity it actually prescribes ----
test('plan items carry the effective intensity: progression raises it on normal days only', () => {
  const squats = { ...exById('ex-squats'), progressionLevel: 4 };
  const run = (over) => recommend(baseInput({ exercises: [squats], sessions: steadyHistory(), ...over }));
  const intensities = (rec) => rec.items.map((i) => i.intensity);

  const normal = run();
  assert.equal(normal.meta.mode, 'normal');
  assert.deepEqual([...new Set(intensities(normal))], [3], 'level 4 squats are prescribed as hard');

  const light = run({ plannedSessions: [planned({ minutes: 60 })] });
  assert.equal(light.meta.mode, 'light');
  assert.deepEqual([...new Set(intensities(light))], [2], 'a light day ignores the raised level');

  const taper = run({ plannedSessions: [planned({ daysAhead: 1, minutes: 90, intensity: 3 })] });
  assert.equal(taper.meta.mode, 'taper');
  assert.deepEqual([...new Set(intensities(taper))], [2]);

  const recovery = run({ sessions: [...steadyHistory(), session({ daysAgo: 1, minutes: 120, intensity: 3 }), session({ daysAgo: 0, minutes: 120, intensity: 3 })] });
  assert.equal(recovery.meta.mode, 'recovery');
  assert.deepEqual([...new Set(intensities(recovery))], [2]);
});
