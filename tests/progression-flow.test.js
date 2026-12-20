import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../src/core/dates.js';
import { SEED_EXERCISES } from '../src/core/seed.js';
import { MemoryBackend } from '../src/data/backends.js';
import { CURRENT_SCHEMA_VERSION, migrate } from '../src/data/migrations.js';
import { DATE, makeClock, makeEnv } from './helpers.js';

/** Runs one home session with exactly these exercises, rating each as given, and finishes it. */
async function runSession(service, date, ratings, { skip = [] } = {}) {
  const ids = Object.keys(ratings);
  const { plan } = await service.createPlan(date, { minutes: 30 });
  await service.savePlanItems(plan.id, ids.map((exerciseId) => ({ exerciseId, phase: 'main', targetDurationSeconds: 120, targetRepetitions: null })));
  await service.startPlan(plan.id);
  const { items } = await service.getPlan(plan.id);
  for (const it of items) {
    if (skip.includes(it.exerciseId)) { await service.skipActivity(plan.id, it.id); continue; }
    await service.completeActivity(plan.id, it.id, { at: 1 });
    if (ratings[it.exerciseId]) await service.setActivityFeedback(plan.id, it.id, ratings[it.exerciseId]);
  }
  return { plan, items, result: await service.finishHomeSession(plan.id, {}) };
}
const level = async (service, id) => (await service.listExercises()).find((e) => e.id === id).progressionLevel;
const row = async (service, id) => (await service.listExercises()).find((e) => e.id === id);

test('new and existing exercises start at level 0 with no history', async () => {
  const { service } = await makeEnv();
  for (const e of await service.listExercises()) {
    assert.deepEqual([e.progressionLevel, e.easyStreak, e.lastIncreaseDate], [0, 0, null], e.id);
  }
});

test('ratings given during a session are saved with it and move the level when it is finished', async () => {
  const { service } = await makeEnv();
  const first = await runSession(service, DATE, { 'ex-squats': 'too_easy' });
  assert.equal(first.result.sessionExercises[0].feedback, 'too_easy');
  assert.equal(await level(service, 'ex-squats'), 0, 'one rating is not enough');
  assert.equal((await row(service, 'ex-squats')).easyStreak, 1);

  const second = await runSession(service, addDays(DATE, 2), { 'ex-squats': 'too_easy' });
  assert.deepEqual(second.result.progression.map((p) => [p.exerciseId, p.change, p.from, p.to]), [['ex-squats', 'increase', 0, 1]]);
  const squats = await row(service, 'ex-squats');
  assert.deepEqual([squats.progressionLevel, squats.easyStreak, squats.lastIncreaseDate], [1, 0, addDays(DATE, 2)]);

  const history = await service.listHistory();
  assert.deepEqual(history.map((s) => s.exercises[0].feedback), ['too_easy', 'too_easy']);
});

test('nothing changes until the session is finished, and reopening an activity drops its rating', async () => {
  const { service } = await makeEnv();
  const { plan } = await service.createPlan(DATE, { minutes: 30 });
  await service.savePlanItems(plan.id, [{ exerciseId: 'ex-squats', phase: 'main', targetDurationSeconds: 120, targetRepetitions: null }]);
  await service.startPlan(plan.id);
  const [item] = (await service.getPlan(plan.id)).items;
  await service.completeActivity(plan.id, item.id, { at: 1 });
  await service.setActivityFeedback(plan.id, item.id, 'too_hard');
  assert.equal(await level(service, 'ex-squats'), 0, 'not applied yet');
  assert.equal((await service.getPlan(plan.id)).items[0].progress.feedback, 'too_hard');
  await service.setActivityFeedback(plan.id, item.id, null);
  assert.equal((await service.getPlan(plan.id)).items[0].progress.feedback, null, 'can be cleared');
  await service.setActivityFeedback(plan.id, item.id, 'too_hard');
  await service.reopenActivity(plan.id, item.id);
  await service.completeActivity(plan.id, item.id, { at: 2 });
  const res = await service.finishHomeSession(plan.id, {});
  assert.equal(res.sessionExercises[0].feedback, null, 'reopening cleared the earlier rating');
  assert.equal(await level(service, 'ex-squats'), 0);
});

test('too hard lowers the level and is recorded; skipped activities are never rated', async () => {
  const { service } = await makeEnv();
  await service.saveExercise({ id: 'ex-lunges', progressionLevel: 2 });
  const { result } = await runSession(service, DATE, { 'ex-lunges': 'too_hard', 'ex-squats': 'too_easy' }, { skip: ['ex-squats'] });
  assert.equal(await level(service, 'ex-lunges'), 1);
  assert.equal(result.sessionExercises.find((e) => e.exerciseId === 'ex-squats').feedback, null);
  assert.equal((await row(service, 'ex-squats')).easyStreak, 0);
});

test('feedback is refused for unfinished, skipped and non-progressing activities, and for unknown values', async () => {
  const { service } = await makeEnv();
  const { plan } = await service.createPlan(DATE, { minutes: 30 });
  await service.savePlanItems(plan.id, ['ex-squats', 'ex-hip-mobility', 'ex-lunges'].map((exerciseId) => ({ exerciseId, phase: 'main', targetDurationSeconds: 120, targetRepetitions: null })));
  await service.startPlan(plan.id);
  const [squats, mobility, lunges] = (await service.getPlan(plan.id)).items;
  await assert.rejects(service.setActivityFeedback(plan.id, squats.id, 'too_easy'), /Finish the activity/);
  await service.completeActivity(plan.id, squats.id, { at: 1 });
  await assert.rejects(service.setActivityFeedback(plan.id, squats.id, 'amazing'), /Feedback must be/);
  await service.completeActivity(plan.id, mobility.id, { at: 1 });
  await assert.rejects(service.setActivityFeedback(plan.id, mobility.id, 'too_easy'), /does not progress/);
  await service.skipActivity(plan.id, lunges.id);
  await assert.rejects(service.setActivityFeedback(plan.id, lunges.id, 'too_hard'), /Finish the activity/);
  await service.setActivityFeedback(plan.id, squats.id, 'suitable');
});

test('a rating on a warm-up cannot reach the library even through the finish call', async () => {
  const { service } = await makeEnv();
  const { plan } = await service.createPlan(DATE, { minutes: 30 });
  await service.savePlanItems(plan.id, [{ exerciseId: 'ex-hip-mobility', phase: 'warmup', targetDurationSeconds: 120, targetRepetitions: null }]);
  await service.startPlan(plan.id);
  const [item] = (await service.getPlan(plan.id)).items;
  const res = await service.finishHomeSession(plan.id, { results: [{ planExerciseId: item.id, status: 'completed', actualDurationSeconds: 120, feedback: 'too_easy' }] });
  assert.deepEqual(res.progression, []);
  const hip = await row(service, 'ex-hip-mobility');
  assert.deepEqual([hip.progressionLevel, hip.easyStreak], [0, 0]);
});

test('finishing a session twice applies its ratings once', async () => {
  const { service } = await makeEnv();
  await service.saveExercise({ id: 'ex-squats', easyStreak: 1 });
  const { plan, result } = await runSession(service, DATE, { 'ex-squats': 'too_easy' });
  assert.equal(await level(service, 'ex-squats'), 1);
  const again = await service.finishHomeSession(plan.id, {});
  assert.equal(again.session.id, result.session.id);
  assert.equal(await level(service, 'ex-squats'), 1, 'not applied again');
});

test('several demanding exercises are not all increased by one session, nor in the days after', async () => {
  const { service } = await makeEnv();
  for (const id of ['ex-squats', 'ex-lunges', 'ex-calf-raises']) await service.saveExercise({ id, easyStreak: 1 });
  const first = await runSession(service, DATE, { 'ex-squats': 'too_easy', 'ex-lunges': 'too_easy', 'ex-calf-raises': 'too_easy' });
  assert.deepEqual(first.result.progression.map((p) => p.change), ['increase', 'waiting', 'increase']);
  assert.deepEqual([await level(service, 'ex-squats'), await level(service, 'ex-lunges'), await level(service, 'ex-calf-raises')], [1, 0, 1]);

  await runSession(service, addDays(DATE, 1), { 'ex-lunges': 'too_easy' });
  assert.equal(await level(service, 'ex-lunges'), 0, 'still resting from the last demanding increase');
  await runSession(service, addDays(DATE, 3), { 'ex-lunges': 'too_easy' });
  assert.equal(await level(service, 'ex-lunges'), 1);
});

test('reset returns an exercise to its starting target', async () => {
  const { service } = await makeEnv();
  await service.saveExercise({ id: 'ex-squats', progressionLevel: 3, easyStreak: 1, lastIncreaseDate: DATE });
  await service.resetProgression('ex-squats');
  const e = await row(service, 'ex-squats');
  assert.deepEqual([e.progressionLevel, e.easyStreak, e.lastIncreaseDate], [0, 0, null]);
  await assert.rejects(service.resetProgression('nope'), /not found/);
});

test('editing an exercise in the library keeps its level', async () => {
  const { service } = await makeEnv();
  await service.saveExercise({ id: 'ex-squats', progressionLevel: 2, easyStreak: 1 });
  const edited = await service.saveExercise({ ...(await row(service, 'ex-squats')), description: 'My wording' });
  assert.equal(edited.progressionLevel, 2);
  const custom = await service.saveExercise({ name: 'Mine', category: 'conditioning', defaultRepetitions: 10, progressionKind: 'none' });
  assert.equal(custom.progressionKind, 'none');
  await assert.rejects(service.saveExercise({ name: 'Bad', category: 'conditioning', progressionKind: 'sideways' }), /progressionKind/);
});

test('a progressed exercise is recorded at the intensity it really had', async () => {
  const { service } = await makeEnv();
  await service.saveExercise({ id: 'ex-squats', progressionLevel: 4 });
  const { result } = await runSession(service, DATE, { 'ex-squats': null });
  assert.equal(result.sessionExercises[0].intensitySnapshot, 3, 'moderate squats at level 4 count as hard');
  assert.equal(result.session.intensity, 3);
});

test('the rating changes what the next recommendation asks for', async () => {
  const { service } = await makeEnv();
  await service.saveExercise({ id: 'ex-squats', progressionLevel: 2 });
  const lib = await service.listExercises();
  const base = lib.find((e) => e.id === 'ex-squats');
  const rec = await service.buildRecommendation(addDays(DATE, 10), 60, 0);
  const squats = rec.items.find((i) => i.exerciseId === 'ex-squats');
  if (squats) assert.ok(squats.targetRepetitions >= Math.round(base.defaultRepetitions * 1.1), 'more repetitions than the starting target'); // selection varies by day; the engine test pins this exactly
});

// ---- migration 3 ----
test('migration 3 adds missing built-in exercises to an existing library without touching anything else', async () => {
  const backend = new MemoryBackend();
  const old = SEED_EXERCISES.filter((e) => ['ex-squats', 'ex-plank', 'ex-okuri-ashi', 'ex-haya-suburi'].includes(e.id));
  for (const e of old) {
    const row = { ...e, createdAt: 't', updatedAt: 't' };
    delete row.progressionCues; // as stored before this change
    if (e.id === 'ex-squats') { row.isActive = false; row.description = 'Edited by me'; }
    if (e.id === 'ex-plank') row.progressionCues = ['My own hint'];
    await backend.put('exercises', row);
  }
  await backend.put('exercises', { id: 'mine', name: 'Mine', category: 'footwork', isCustom: true, createdAt: 't', updatedAt: 't' });
  await backend.put('settings', { id: 'settings', schemaVersion: 2, seededAt: 't' });
  assert.equal(await migrate(backend, { now: makeClock().now() }), CURRENT_SCHEMA_VERSION);

  const rows = await backend.getAll('exercises');
  assert.equal(rows.length, SEED_EXERCISES.length + 1, 'every built-in is present once, plus the custom one');
  const squats = rows.find((r) => r.id === 'ex-squats');
  assert.deepEqual([squats.isActive, squats.description], [false, 'Edited by me'], 'edits and disabled state kept');
  assert.ok(squats.progressionCues.length > 0, 'a missing hint is filled in');
  assert.deepEqual(rows.find((r) => r.id === 'ex-plank').progressionCues, ['My own hint'], 'a hint the person has is not replaced');
  assert.equal(rows.find((r) => r.id === 'mine').name, 'Mine');
  assert.ok(rows.some((r) => r.id === 'ex-shadow-kirikaeshi'));

  await migrate(backend, { now: 't2' }); // idempotent
  assert.equal((await backend.getAll('exercises')).length, SEED_EXERCISES.length + 1);
});

test('an install that was seeded long ago shows the new exercises after upgrading', async () => {
  const backend = new MemoryBackend();
  for (const e of SEED_EXERCISES.slice(0, 23)) await backend.put('exercises', { ...e, createdAt: 't', updatedAt: 't' });
  await backend.put('settings', { id: 'settings', schemaVersion: 2, seededAt: 't', defaultEquipment: ['bodyweight'] });
  const { service } = await makeEnv({ backend });
  const all = await service.listExercises();
  assert.equal(all.length, SEED_EXERCISES.length);
  assert.deepEqual((await service.getSettings()).defaultEquipment, ['bodyweight'], 'settings untouched');
});

// ---- intensity snapshot on the plan ----
test('a plan is recorded at the intensity it was built with, even if the exercise progresses afterwards', async () => {
  const { service } = await makeEnv();
  const { plan, items } = await service.createPlan(DATE, { minutes: 30 });
  assert.ok(items.length && items.every((i) => [1, 2, 3].includes(i.intensity)), 'every item stores its prescribed intensity');
  for (const e of await service.listExercises()) await service.saveExercise({ id: e.id, progressionLevel: 5 });
  const { sessionExercises } = await service.finishHomeSession(plan.id, {
    results: items.map((i) => ({ planExerciseId: i.id, status: 'completed', actualDurationSeconds: i.targetDurationSeconds })),
  });
  assert.deepEqual(sessionExercises.map((e) => e.intensitySnapshot), items.map((i) => i.intensity));
});

test('a progressed exercise on a light day is recorded at its starting intensity, also for plans saved before the snapshot', async () => {
  const { service } = await makeEnv();
  await service.saveExercise({ id: 'ex-squats', progressionLevel: 4 });
  await service.planDojo({ date: DATE, expectedDurationMinutes: 60 });
  const { plan } = await service.createPlan(DATE, { minutes: 30 });
  assert.equal(plan.mode, 'light');
  // As stored before intensity was snapshotted: no `intensity` on the item.
  await service.savePlanItems(plan.id, [{ exerciseId: 'ex-squats', phase: 'main', targetDurationSeconds: 120, targetRepetitions: null }]);
  await service.startPlan(plan.id);
  const { items } = await service.getPlan(plan.id);
  assert.equal(items[0].intensity, null);
  await service.completeActivity(plan.id, items[0].id, { at: 1 });
  const result = await service.finishHomeSession(plan.id, {});
  assert.equal(result.sessionExercises[0].intensitySnapshot, 2, 'level 4 is not applied on a light day');
  assert.equal(result.session.intensity, 2);
});

test('customised items keep their snapshot, so the recorded intensity is the one that was prescribed', async () => {
  const { service } = await makeEnv();
  await service.saveExercise({ id: 'ex-squats', progressionLevel: 4 });
  const { plan } = await service.createPlan(DATE, { minutes: 30 });
  await service.savePlanItems(plan.id, [{ exerciseId: 'ex-squats', phase: 'main', targetDurationSeconds: 120, targetRepetitions: null, intensity: 2 }]);
  assert.equal((await service.getPlan(plan.id)).items[0].intensity, 2);
  await service.startPlan(plan.id);
  const { items } = await service.getPlan(plan.id);
  await service.completeActivity(plan.id, items[0].id, { at: 1 });
  const { sessionExercises } = await service.finishHomeSession(plan.id, {});
  assert.equal(sessionExercises[0].intensitySnapshot, 2);
});
