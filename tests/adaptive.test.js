import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recommend } from '../src/core/engine.js';
import { findGaps } from '../src/core/gaps.js';
import { exerciseIsCompatible } from '../src/core/equipment.js';
import { addDays } from '../src/core/dates.js';
import { SEED_EXERCISES } from '../src/core/seed.js';
import { MemoryBackend } from '../src/data/backends.js';
import { DATE, EXERCISES, baseInput, exById, finishAll, makeEnv, planned, seconds, session, steadyHistory } from './helpers.js';

const YESTERDAY = addDays(DATE, -1);
const item = (id, sec = 300) => ({ exerciseId: `ex-${id}`, phase: 'main', targetDurationSeconds: sec });
const plan = (status, over = {}) => ({ date: YESTERDAY, status, createdAt: '1', items: [item('okuri-ashi'), item('squats')], ...over });
const done = (id, category, sec, status = 'completed') => ({ exerciseId: `ex-${id}`, categorySnapshot: category, status, actualDurationSeconds: sec });
const footworkOnly = session({ daysAgo: 1, minutes: 5, exercises: [done('okuri-ashi', 'footwork', 300), done('squats', 'conditioning', 0, 'skipped')] });
const gaps = (plans, sessions = []) => findGaps({ date: DATE, plans, sessions, exercises: EXERCISES });

test('new exercises are complete, and bare-hand work never needs a shinai', () => {
  const added = ['shomen-suburi', 'naname-buri', 'empty-naname-buri', 'hiki-men', 'empty-hiki-men', 'maai-control', 'bird-dog', 'single-leg-reach', 'ytw-raises', 'knee-to-wall', 'wall-slides', 'hip-90-90'];
  for (const id of added) {
    const e = exById(`ex-${id}`);
    assert.ok(e && e.steps.length && e.keyPoints.length && e.commonMistakes.length && e.safetyNotes, id);
  }
  for (const id of ['empty-naname-buri', 'empty-hiki-men']) assert.ok(exerciseIsCompatible(exById(`ex-${id}`), ['bodyweight']), id);
  const names = SEED_EXERCISES.map((e) => e.name.toLowerCase().replace(/[^a-z0-9]/g, ''));
  assert.equal(new Set(names).size, names.length);
});

test('full, partial, skipped and rest days are told apart', () => {
  const full = session({ daysAgo: 1, exercises: [done('okuri-ashi', 'footwork', 300), done('squats', 'conditioning', 300)] });
  assert.deepEqual(gaps([plan('completed')], [full]), {});
  assert.deepEqual(Object.keys(gaps([plan('partial')], [footworkOnly])), ['conditioning']);
  const half = session({ daysAgo: 1, exercises: [done('okuri-ashi', 'footwork', 150, 'partial'), done('squats', 'conditioning', 150, 'partial')] });
  assert.equal(gaps([plan('partial')], [half]).conditioning, 0.5);
  assert.deepEqual(Object.keys(gaps([plan('skipped')])), ['footwork', 'conditioning']);
  assert.deepEqual(gaps([plan('skipped', { skipReason: 'rest' })]), {});
  assert.deepEqual(gaps([plan('recommended', { date: DATE })]), {}, "today's open plan is not a gap");
});

test('dojo training covers kendo categories, and later training pays a gap off', () => {
  const dojo = session({ daysAgo: 1, type: 'dojo', minutes: 60 });
  assert.deepEqual(Object.keys(gaps([plan('skipped')], [dojo])), ['conditioning']);
  const later = session({ exercises: [done('squats', 'conditioning', 300)] });
  assert.equal(gaps([plan('partial')], [footworkOnly, later]).conditioning, undefined);
});

test('a gap adds some of that category without a longer session', () => {
  const sessions = [...steadyHistory(), footworkOnly];
  let base = 0, adapted = 0;
  for (let variant = 0; variant < 8; variant++) {
    const a = recommend(baseInput({ sessions, variant }));
    const b = recommend(baseInput({ sessions, variant, plans: [plan('partial')] }));
    const cond = (i) => i.category === 'conditioning';
    base += seconds(a, cond); adapted += seconds(b, cond);
    assert.ok(Math.abs(seconds(a) - seconds(b)) <= 60);
    assert.ok(seconds(b, cond) <= seconds(b) * 0.55, 'not concentrated on one category');
  }
  assert.ok(adapted > base, `${adapted} > ${base}`);
});

test('recovery and taper ignore gaps; cancelled dojo sessions are ignored', () => {
  const hard = [session({ daysAgo: 1, minutes: 90, intensity: 3 })];
  const tomorrow = planned({ daysAhead: 1, minutes: 90, intensity: 3 });
  for (const over of [{ sessions: hard }, { plannedSessions: [tomorrow] }]) {
    assert.deepEqual(recommend(baseInput({ ...over, plans: [plan('skipped')] })).items, recommend(baseInput(over)).items);
  }
  const cancelled = planned({ status: 'cancelled' });
  assert.deepEqual(recommend(baseInput({ plannedSessions: [cancelled] })), recommend(baseInput()));
});

test('after a dojo session today, any further recommendation is light', () => {
  const rec = recommend(baseInput({ sessions: [...steadyHistory(), session({ type: 'dojo', minutes: 45 })] }));
  assert.equal(rec.meta.mode, 'light');
  assert.match(rec.reason, /already trained at the dojo/);
});

test('service: a partly done day adapts the next plan once, and leaves history and edits alone', async () => {
  const { service, repo } = await makeEnv();
  const first = await service.createPlan(YESTERDAY, { minutes: 30 });
  const results = first.items.filter((i) => i.exercise.category === 'footwork')
    .map((i) => ({ planExerciseId: i.id, status: 'completed', actualDurationSeconds: i.targetDurationSeconds }));
  await service.finishHomeSession(first.plan.id, { results });
  const history = JSON.stringify(await service.listHistory());

  const next = await service.createPlan(DATE, { minutes: 30 });
  assert.match(next.plan.recommendationReason, /left unfinished/);
  for (let i = 0; i < 3; i++) assert.deepEqual((await service.refreshRecommendation(DATE)).items.map((x) => x.id), next.items.map((x) => x.id));
  assert.equal(JSON.stringify(await service.listHistory()), history);

  await service.startPlan(next.plan.id);
  await service.recordDojoKeiko({ date: DATE, durationMinutes: 60 });
  assert.equal((await service.refreshRecommendation(DATE)).plan.status, 'started');
  await finishAll(service, next.plan.id);
  await service.refreshRecommendation(DATE);
  assert.equal((await repo.list('trainingPlans')).length, 2, 'no extra session is generated');
});

test('upgrade from schema 3 adds built-ins once, without duplicating a custom exercise', async () => {
  const backend = new MemoryBackend();
  const old = await makeEnv({ backend });
  for (const id of ['ex-bird-dog', 'ex-hiki-men']) await backend.delete('exercises', id);
  await old.service.saveExercise({ name: 'Bird-dog', category: 'conditioning' });
  await old.service.saveExercise({ id: 'ex-squats', progressionLevel: 2 });
  await backend.put('settings', { ...(await backend.get('settings', 'settings')), schemaVersion: 3 });
  const { service } = await makeEnv({ backend });
  const all = await service.listExercises();
  assert.equal(all.filter((e) => /bird.?dog/i.test(e.name)).length, 1);
  assert.ok(all.some((e) => e.id === 'ex-hiki-men'));
  assert.equal(all.find((e) => e.id === 'ex-squats').progressionLevel, 2);
});
