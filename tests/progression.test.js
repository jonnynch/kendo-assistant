import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEMANDING_COOLDOWN_DAYS, MAX_LEVEL, MIN_LEVEL, applyFeedback, canProgress, currentCue, describeProgression,
  effectiveExercise, levelFactor, progressionKind, summarizeProgression,
} from '../src/core/progression.js';
import { addDays } from '../src/core/dates.js';
import { SEED_EXERCISES } from '../src/core/seed.js';
import { exById } from './helpers.js';

const D = '2026-12-19';
const ex = (id, over = {}) => ({ ...exById(id), ...over });
const rate = (library, entries, date = D) => applyFeedback(library, entries, date);
const entry = (exerciseId, feedback, status = 'completed') => ({ exerciseId, feedback, status });
const stored = (res, id) => res.updates.find((u) => u.id === id)?.patch;

test('progression kind: reps when there is a rep target, otherwise duration, and never for maintenance exercises', () => {
  assert.equal(progressionKind(exById('ex-squats')), 'reps');
  assert.equal(progressionKind(exById('ex-plank')), 'duration');
  assert.equal(progressionKind({ category: 'conditioning', progressionKind: 'none', defaultRepetitions: 10 }), 'none', 'explicit choice wins');
  assert.equal(progressionKind({ category: 'conditioning', progressionKind: 'bogus', defaultRepetitions: 10 }), 'reps', 'invalid choice falls back');
  for (const e of SEED_EXERCISES.filter((x) => x.category === 'recovery' || x.tags.length)) {
    assert.equal(progressionKind(e), 'none', `${e.id} is warm-up, cool-down or recovery`);
    assert.equal(canProgress(e), false);
  }
  // Even an explicit setting cannot make a maintenance exercise progress.
  assert.equal(progressionKind({ category: 'conditioning', tags: ['warmup'], progressionKind: 'reps', defaultRepetitions: 10 }), 'none');
  assert.equal(progressionKind({ category: 'recovery', progressionKind: 'duration' }), 'none');
});

test('each level is worth 10% on the one lever, and a level on a warm-up changes nothing', () => {
  const squats = ex('ex-squats');
  assert.equal(levelFactor(0), 1);
  assert.equal(levelFactor(3), 1.3);
  assert.equal(effectiveExercise(ex('ex-squats', { progressionLevel: 2 })).defaultRepetitions, 18, '15 reps x 1.2');
  assert.equal(effectiveExercise(ex('ex-squats', { progressionLevel: 2 })).defaultDurationSeconds, squats.defaultDurationSeconds, 'time slot unchanged for reps exercises');
  const plank = ex('ex-plank', { progressionLevel: 3 });
  assert.equal(effectiveExercise(plank).defaultDurationSeconds, 156, '120 s x 1.3');
  assert.equal(effectiveExercise(plank).defaultRepetitions, null);
  const warm = ex('ex-hip-mobility', { progressionLevel: 5 });
  assert.equal(effectiveExercise(warm), warm, 'unchanged object');
  assert.equal(effectiveExercise(squats), squats, 'level 0 is the library exercise itself');
});

test('difficulty rises at level 3 and intensity at level 4, capped at 3', () => {
  const l = (n) => effectiveExercise(ex('ex-squats', { progressionLevel: n }));
  assert.deepEqual([l(2).difficulty, l(2).intensity], [1, 2]);
  assert.deepEqual([l(3).difficulty, l(3).intensity], [2, 2]);
  assert.deepEqual([l(4).difficulty, l(4).intensity], [2, 3]);
  const hard = effectiveExercise(ex('ex-haya-suburi', { progressionLevel: 5 }));
  assert.deepEqual([hard.difficulty, hard.intensity], [3, 3], 'never above 3');
});

test('light, taper and recovery days ignore a raised level but still honour a lowered one', () => {
  const up = ex('ex-squats', { progressionLevel: 4 });
  assert.equal(effectiveExercise(up, { push: false }).defaultRepetitions, 15);
  assert.equal(effectiveExercise(up, { push: false }).intensity, 2);
  const down = ex('ex-squats', { progressionLevel: -2 });
  assert.equal(effectiveExercise(down, { push: false }).defaultRepetitions, 12);
});

test('Too easy twice in a row raises the level by one; the first rating alone changes nothing', () => {
  let lib = [ex('ex-squats')];
  let r = rate(lib, [entry('ex-squats', 'too_easy')]);
  assert.deepEqual(r.results.map((x) => x.change), ['hold']);
  assert.deepEqual(stored(r, 'ex-squats'), { progressionLevel: 0, easyStreak: 1, lastIncreaseDate: null });
  lib = [{ ...lib[0], ...stored(r, 'ex-squats') }];
  r = rate(lib, [entry('ex-squats', 'too_easy')], addDays(D, 2));
  assert.deepEqual(r.results[0], { exerciseId: 'ex-squats', name: 'Bodyweight squats', change: 'increase', from: 0, to: 1 });
  assert.deepEqual(stored(r, 'ex-squats'), { progressionLevel: 1, easyStreak: 0, lastIncreaseDate: addDays(D, 2) });
});

test('Suitable holds the level and starts the count again', () => {
  const lib = [ex('ex-squats', { easyStreak: 1, progressionLevel: 2 })];
  const r = rate(lib, [entry('ex-squats', 'suitable')]);
  assert.deepEqual(stored(r, 'ex-squats'), { progressionLevel: 2, easyStreak: 0, lastIncreaseDate: null });
  assert.equal(r.results[0].change, 'hold');
});

test('Too hard lowers the level straight away, resets the count and stops at the minimum', () => {
  let r = rate([ex('ex-squats', { progressionLevel: 3, easyStreak: 1 })], [entry('ex-squats', 'too_hard')]);
  assert.deepEqual([r.results[0].change, r.results[0].to, stored(r, 'ex-squats').easyStreak], ['decrease', 2, 0]);
  r = rate([ex('ex-squats', { progressionLevel: MIN_LEVEL })], [entry('ex-squats', 'too_hard')]);
  assert.deepEqual([r.results[0].change, r.results[0].to], ['hold', MIN_LEVEL]);
  r = rate([ex('ex-squats')], [entry('ex-squats', 'too_hard', 'partial')]);
  assert.equal(r.results[0].to, -1, 'a partly done exercise can be rated too hard');
});

test('Too easy only counts for exercises done in full; skipped and unrated ones are ignored', () => {
  const lib = [ex('ex-squats', { easyStreak: 1 })];
  assert.equal(rate(lib, [entry('ex-squats', 'too_easy', 'partial')]).updates.length, 0, 'partial + too easy says nothing');
  assert.equal(rate(lib, [entry('ex-squats', 'too_easy', 'skipped')]).updates.length, 0);
  assert.equal(rate(lib, [entry('ex-squats', null)]).updates.length, 0, 'no rating, no change');
  assert.equal(rate(lib, [entry('ex-squats', 'nonsense')]).updates.length, 0);
  assert.equal(rate(lib, [entry('ex-missing', 'too_easy')]).updates.length, 0);
});

test('warm-up, cool-down and recovery exercises are never changed by a rating', () => {
  const lib = ['ex-hip-mobility', 'ex-easy-walk', 'ex-calf-hamstring-stretch'].map((id) => ex(id, { easyStreak: 1 }));
  const r = rate(lib, lib.map((e) => entry(e.id, 'too_easy')));
  assert.deepEqual(r, { updates: [], results: [] });
});

test('the level stops at the maximum', () => {
  const lib = [ex('ex-calf-raises', { progressionLevel: MAX_LEVEL, easyStreak: 1 })];
  const r = rate(lib, [entry('ex-calf-raises', 'too_easy')]);
  assert.equal(r.results[0].change, 'max');
  assert.equal(stored(r, 'ex-calf-raises').progressionLevel, MAX_LEVEL);
  assert.match(describeProgression(lib[0]), /highest level/);
});

test('only one demanding exercise goes up per session; the others wait and keep their count', () => {
  const lib = [ex('ex-squats', { easyStreak: 1 }), ex('ex-lunges', { easyStreak: 1 }), ex('ex-calf-raises', { easyStreak: 1 })];
  assert.deepEqual(lib.map((e) => e.intensity), [2, 2, 1]);
  const r = rate(lib, lib.map((e) => entry(e.id, 'too_easy')));
  assert.deepEqual(r.results.map((x) => [x.exerciseId, x.change]), [['ex-squats', 'increase'], ['ex-lunges', 'waiting'], ['ex-calf-raises', 'increase']],
    'a light exercise is not held back by a demanding one');
  assert.deepEqual(stored(r, 'ex-lunges'), { progressionLevel: 0, easyStreak: 2, lastIncreaseDate: null }, 'rating is kept, so it goes up as soon as it is allowed');
});

test('a waiting exercise goes up once the cool-down after the last demanding increase has passed', () => {
  const squats = ex('ex-squats', { progressionLevel: 1, lastIncreaseDate: D });
  const lunges = ex('ex-lunges', { easyStreak: 2 });
  for (let days = 0; days < DEMANDING_COOLDOWN_DAYS; days++) {
    const r = rate([squats, lunges], [entry('ex-lunges', 'too_easy')], addDays(D, days));
    assert.equal(r.results[0].change, 'waiting', `day +${days}`);
  }
  const r = rate([squats, lunges], [entry('ex-lunges', 'too_easy')], addDays(D, DEMANDING_COOLDOWN_DAYS));
  assert.equal(r.results[0].change, 'increase');
});

test('rating summaries list only real changes', () => {
  const lines = summarizeProgression([
    { name: 'A', change: 'increase', to: 1 }, { name: 'B', change: 'hold', to: 0 }, { name: 'C', change: 'decrease', to: -1 },
    { name: 'D', change: 'waiting', to: 0 },
  ]);
  assert.equal(lines.length, 3);
  assert.match(lines[0], /A: up to level \+1/);
  assert.match(lines[1], /C: eased to level -1/);
});

test('level hints appear from level 1 and the last hint repeats', () => {
  const e = { category: 'conditioning', defaultRepetitions: 10, progressionCues: ['one', 'two'] };
  assert.equal(currentCue({ ...e, progressionLevel: 0 }), '');
  assert.equal(currentCue({ ...e, progressionLevel: 1 }), 'one');
  assert.equal(currentCue({ ...e, progressionLevel: 4 }), 'two');
  assert.equal(currentCue({ ...e, progressionLevel: -1 }), '');
  assert.equal(currentCue({ category: 'recovery', progressionCues: ['x'], progressionLevel: 3 }), '');
});
