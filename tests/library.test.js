import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATEGORIES, EQUIPMENT } from '../src/core/constants.js';
import { recommend } from '../src/core/engine.js';
import { exerciseIsCompatible } from '../src/core/equipment.js';
import { canProgress, progressionKind } from '../src/core/progression.js';
import { SEED_EXERCISES } from '../src/core/seed.js';
import { DATE, EXERCISES, baseInput, exById, planned, session, steadyHistory } from './helpers.js';

const bw = (e) => e.equipment.every((q) => q === 'bodyweight');
const inCat = (c, pred = () => true) => SEED_EXERCISES.filter((e) => e.category === c && pred(e));

test('library entries are unique and complete', () => {
  assert.equal(new Set(SEED_EXERCISES.map((e) => e.id)).size, SEED_EXERCISES.length, 'unique ids');
  assert.equal(new Set(SEED_EXERCISES.map((e) => e.name.toLowerCase())).size, SEED_EXERCISES.length, 'unique names');
  for (const e of SEED_EXERCISES) {
    assert.ok(CATEGORIES.includes(e.category), e.id);
    assert.ok(e.defaultDurationSeconds >= 60 && e.defaultDurationSeconds <= 600, `${e.id} duration is practical`);
    assert.ok(e.defaultRepetitions === null || e.defaultRepetitions > 0, e.id);
    assert.ok([1, 2, 3].includes(e.difficulty) && [1, 2, 3].includes(e.intensity), e.id);
    assert.ok(e.equipment.length > 0 && e.equipment.every((q) => EQUIPMENT.includes(q)), `${e.id} equipment`);
    assert.ok(e.equipment.length === 1, `${e.id} needs one kind of equipment, suitable for solo home practice`);
    assert.ok(e.safetyNotes.length > 10, `${e.id} safety note`);
  }
});

test('the library covers the kendo drills and conditioning goals that were asked for', () => {
  const ids = new Set(SEED_EXERCISES.map((e) => e.id));
  for (const id of ['joge-buri', 'zenshin-kotai', 'haya-suburi', 'haya-suburi-footwork', 'okuri-ashi', 'ashi-sabaki', 'fumikomi', 'soft-fumikomi',
    'shadow-kirikaeshi', 'empty-kirikaeshi', 'empty-suburi', 'empty-haya-suburi', 'sayu-men-suburi', 'kote-suburi', 'kamae-hold']) {
    assert.ok(ids.has(`ex-${id}`), `ex-${id}`);
  }
  const goals = {
    legs: ['squats', 'lunges', 'step-ups', 'wall-sit', 'glute-bridge', 'calf-raises'],
    core: ['plank', 'side-plank', 'dead-bug'],
    balance: ['single-leg-balance'],
    speed: ['quick-feet', 'skater-hops', 'haya-suburi'],
    endurance: ['stamina-intervals', 'skipping-rope', 'mountain-climbers'],
    mobility: ['hip-flexor-stretch', 'quad-stretch', 'thoracic-rotation', 'deep-squat-mobility', 'hip-mobility'],
  };
  for (const [goal, list] of Object.entries(goals)) for (const id of list) assert.ok(ids.has(`ex-${id}`), `${goal}: ex-${id}`);
});

test('there is enough bodyweight-only and shinai work in every category', () => {
  assert.ok(inCat('footwork', bw).length >= 6);
  assert.ok(inCat('technique', bw).length >= 4, 'empty-hand technique for travel');
  assert.ok(inCat('technique', (e) => e.equipment.includes('shinai')).length >= 8);
  assert.ok(inCat('conditioning', bw).length >= 10);
  assert.ok(inCat('recovery', bw).length === inCat('recovery').length, 'all recovery work needs no equipment');
  assert.ok(inCat('recovery', (e) => e.tags.includes('warmup')).length >= 4);
  assert.ok(inCat('recovery', (e) => e.tags.includes('cooldown')).length >= 6);
});

test('nothing in the library needs equipment beyond bodyweight, a shinai or basic fitness gear', () => {
  assert.deepEqual([...new Set(SEED_EXERCISES.flatMap((e) => e.equipment))].sort(), ['bodyweight', 'fitness', 'shinai']);
});

test('built-in warm-up, cool-down and recovery exercises never progress; the rest can', () => {
  for (const e of SEED_EXERCISES) {
    const maintenance = e.category === 'recovery' || e.tags.length > 0;
    assert.equal(canProgress(e), !maintenance, e.id);
    assert.ok(!maintenance || progressionKind(e) === 'none');
  }
});

// ---- recommendations ----
const variants = [0, 1, 2, 3, 4, 5, 6, 7];
const days = [0, 1, 2, 3, 4, 5, 6];
const equipmentOf = (rec) => rec.items.map((i) => exById(i.exerciseId));

test('a bodyweight-only (travelling) plan never contains shinai or fitness exercises, and still has substance', () => {
  for (const d of days) for (const variant of variants) {
    for (const minutes of [15, 30, 60]) {
      const date = `2026-12-${String(10 + d).padStart(2, '0')}`;
      const rec = recommend(baseInput({ date, availableMinutes: minutes, variant, defaultEquipment: ['bodyweight'], sessions: steadyHistory(date) }));
      assert.ok(rec.items.length >= 3, `${date} v${variant} ${minutes}min`);
      for (const e of equipmentOf(rec)) assert.ok(bw(e), `${e.id} in a bodyweight-only plan`);
    }
  }
});

test('a temporary equipment override still wins over the defaults with the larger library', () => {
  const overrides = [{ id: 'o1', startDate: DATE, endDate: DATE, availableEquipment: ['bodyweight'], createdAt: 't' }];
  for (const variant of variants) {
    const rec = recommend(baseInput({ overrides, variant, sessions: steadyHistory() }));
    assert.equal(rec.equipmentSource, 'override');
    for (const e of equipmentOf(rec)) assert.ok(bw(e), e.id);
  }
});

test('without fitness equipment no fitness exercise is chosen, with a shinai shinai drills can appear', () => {
  let sawShinai = false;
  for (const variant of variants) for (const d of days) {
    const date = `2026-12-${String(10 + d).padStart(2, '0')}`;
    const rec = recommend(baseInput({ date, variant, defaultEquipment: ['bodyweight', 'shinai'], sessions: steadyHistory(date) }));
    for (const e of equipmentOf(rec)) {
      assert.ok(!e.equipment.includes('fitness'), e.id);
      if (e.equipment.includes('shinai')) sawShinai = true;
    }
  }
  assert.ok(sawShinai);
});

test('the larger library gives variety across days and regenerations', () => {
  const seen = new Set();
  for (const variant of variants) for (const d of days) {
    const date = `2026-12-${String(10 + d).padStart(2, '0')}`;
    for (const i of recommend(baseInput({ date, variant, sessions: steadyHistory(date) })).items) seen.add(i.exerciseId);
  }
  assert.ok(seen.size >= 30, `${seen.size} different exercises used`);
});

test('beginners (little history) still get only beginner-level exercises', () => {
  for (const variant of variants) {
    const rec = recommend(baseInput({ variant, sessions: [] }));
    for (const e of equipmentOf(rec)) assert.equal(e.difficulty, 1, e.id);
  }
});

// ---- warm-up exclusion ----
const withLevel = (ids, level) => EXERCISES.map((e) => (ids.includes(e.id) ? { ...e, progressionLevel: level, easyStreak: 2 } : e));

test('warm-up, cool-down and recovery targets ignore any stored level', () => {
  const maintenance = EXERCISES.filter((e) => e.category === 'recovery').map((e) => e.id);
  for (const variant of variants) {
    const plain = recommend(baseInput({ variant, sessions: steadyHistory() }));
    const high = recommend(baseInput({ variant, sessions: steadyHistory(), exercises: withLevel(maintenance, 5) }));
    assert.deepEqual(high.items, plain.items);
    const low = recommend(baseInput({ variant, sessions: steadyHistory(), exercises: withLevel(maintenance, -2) }));
    assert.deepEqual(low.items, plain.items);
  }
});

// ---- progression in the engine ----
const find = (rec, id) => rec.items.find((i) => i.exerciseId === id);

test('a raised level raises repetitions for the same time slot, and nothing else changes', () => {
  let checked = 0;
  for (const variant of variants) for (const d of days) {
    const date = `2026-12-${String(10 + d).padStart(2, '0')}`;
    const input = baseInput({ date, variant, sessions: steadyHistory(date) });
    const base = recommend(input);
    const up = recommend({ ...input, exercises: withLevel(['ex-squats', 'ex-zenshin-kotai'], 2) });
    assert.deepEqual(up.items.map((i) => [i.exerciseId, i.phase, i.targetDurationSeconds]), base.items.map((i) => [i.exerciseId, i.phase, i.targetDurationSeconds]), 'same exercises and times');
    for (const id of ['ex-squats', 'ex-zenshin-kotai']) {
      const a = find(base, id), b = find(up, id);
      if (!a) continue;
      checked++;
      assert.ok(b.targetRepetitions > a.targetRepetitions, `${id}: ${a.targetRepetitions} -> ${b.targetRepetitions}`);
      assert.ok(b.targetRepetitions <= Math.ceil(a.targetRepetitions * 1.3), `${id} about +20%`);
    }
    for (const a of base.items) if (!['ex-squats', 'ex-zenshin-kotai'].includes(a.exerciseId)) assert.equal(find(up, a.exerciseId).targetRepetitions, a.targetRepetitions);
  }
  assert.ok(checked > 5, 'the exercises were actually planned');
});

test('a lowered level eases repetitions', () => {
  for (const variant of variants) {
    const input = baseInput({ variant, sessions: steadyHistory() });
    const a = find(recommend(input), 'ex-squats');
    const b = find(recommend({ ...input, exercises: withLevel(['ex-squats'], -2) }), 'ex-squats');
    if (a && b) assert.ok(b.targetRepetitions < a.targetRepetitions);
  }
});

test('light, taper and recovery days use starting targets, not raised ones', () => {
  const ids = EXERCISES.filter((e) => e.category !== 'recovery').map((e) => e.id);
  const cases = {
    light: { plannedSessions: [planned({ daysAhead: 0, minutes: 90, intensity: 2 })] },
    taper: { plannedSessions: [planned({ daysAhead: 1, minutes: 90, intensity: 2 })] },
    recovery: { sessions: [session({ daysAgo: 1, minutes: 120, intensity: 3 })] },
  };
  for (const [mode, extra] of Object.entries(cases)) for (const variant of variants) {
    const input = baseInput({ variant, sessions: steadyHistory(), ...extra });
    const base = recommend(input);
    assert.equal(base.meta.mode, mode);
    assert.equal(base.meta.progressionApplied, false);
    assert.deepEqual(recommend({ ...input, exercises: withLevel(ids, 5) }).items, base.items, `${mode} day`);
  }
});

test('a highly progressed exercise counts as harder, so easy days leave it out', () => {
  const squatsMax = EXERCISES.map((e) => (e.id === 'ex-squats' ? { ...e, progressionLevel: 4 } : e)); // moderate -> hard
  for (const variant of variants) {
    // Fatigued enough for 'easy' mode (max intensity 2), but not for recovery.
    const input = baseInput({ variant, exercises: squatsMax, sessions: [session({ daysAgo: 1, minutes: 60, intensity: 3 }), ...steadyHistory()] });
    const rec = recommend(input);
    assert.equal(rec.meta.mode, 'easy');
    assert.ok(!find(rec, 'ex-squats'), 'hard-level squats are not used in easy mode');
  }
});

// ---- training load around dojo ----
const conditioning = (rec) => equipmentOf(rec).filter((e) => e.category === 'conditioning');

test('the day before a demanding dojo session has only light conditioning', () => {
  for (const variant of variants) for (const d of days) {
    const date = `2026-12-${String(10 + d).padStart(2, '0')}`;
    const rec = recommend(baseInput({ date, variant, availableMinutes: 45, sessions: steadyHistory(date), plannedSessions: [planned({ date, daysAhead: 1, minutes: 90, intensity: 2 })] }));
    assert.equal(rec.meta.mode, 'taper');
    for (const e of conditioning(rec)) assert.equal(e.intensity, 1, `${e.id} before a demanding dojo session`);
  }
});

test('the day after a demanding dojo session has only light conditioning, unlike after the same load at home', () => {
  let homeHadHeavier = false;
  for (const variant of variants) for (const d of days) {
    const date = `2026-12-${String(10 + d).padStart(2, '0')}`;
    const hist = steadyHistory(date);
    const dojo = recommend(baseInput({ date, variant, availableMinutes: 45, sessions: [...hist, session({ date, daysAgo: 1, minutes: 45, intensity: 3, type: 'dojo' })] }));
    assert.equal(dojo.meta.mode, 'easy');
    for (const e of conditioning(dojo)) assert.equal(e.intensity, 1, `${e.id} after dojo`);
    const home = recommend(baseInput({ date, variant, availableMinutes: 45, sessions: [...hist, session({ date, daysAgo: 1, minutes: 45, intensity: 3, type: 'home' })] }));
    if (conditioning(home).some((e) => e.intensity >= 2)) homeHadHeavier = true;
  }
  assert.ok(homeHadHeavier, 'the cap comes from the dojo rule, not from the load alone');
});

test('a light dojo session does not limit conditioning', () => {
  const rec = recommend(baseInput({ sessions: [...steadyHistory(), session({ daysAgo: 1, minutes: 30, intensity: 1, type: 'dojo' })] }));
  assert.equal(rec.meta.conditioningCap, 3);
});
