import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SEED_EXERCISES } from '../src/core/seed.js';
import { MemoryBackend } from '../src/data/backends.js';
import { CURRENT_SCHEMA_VERSION, migrate } from '../src/data/migrations.js';
import { Repository } from '../src/data/repository.js';
import { normalizeRecord } from '../src/data/validate.js';
import { finishAll, makeClock, makeEnv } from './helpers.js';

test('first run seeds the exercise library and default settings', async () => {
  const { service } = await makeEnv();
  const all = await service.listExercises();
  assert.equal(all.length, SEED_EXERCISES.length);
  assert.ok(all.length >= 40 && all.length <= 80);
  for (const c of ['footwork', 'technique', 'conditioning', 'recovery']) assert.ok(all.some((e) => e.category === c));
  for (const e of all) {
    assert.ok(e.name && e.description && e.instructions && e.safetyNotes && e.defaultDurationSeconds > 0);
    assert.ok(e.equipment.length > 0 && [1, 2, 3].includes(e.difficulty) && [1, 2, 3].includes(e.intensity));
    assert.equal(e.isActive, true);
    assert.equal(e.isCustom, false);
    assert.ok(e.createdAt && e.updatedAt);
  }
  const settings = await service.getSettings();
  assert.deepEqual(settings.defaultEquipment, ['bodyweight', 'shinai', 'fitness']);
  assert.equal(settings.schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal(settings.reminders, null);
});

test('data survives a page reload', async () => {
  const env = await makeEnv();
  const { service } = env;
  await service.saveExercise({ name: 'Custom drill', category: 'footwork', equipment: ['bodyweight'] });
  await service.setExerciseActive('ex-plank', false);
  await service.updateSettings({ defaultEquipment: ['bodyweight', 'shinai'], defaultAvailableMinutes: 25 });
  await service.addOverride({ startDate: '2026-12-19', endDate: '2026-12-24', availableEquipment: ['bodyweight'], notes: 'trip' });
  const dojo = await service.planDojo({ date: '2026-12-27', startTime: '18:30', expectedDurationMinutes: 90, sessionType: 'kihon', expectedIntensity: 2 });
  const { plan } = await service.createPlan('2026-12-19', { minutes: 25 });
  await finishAll(service, plan.id);
  await service.recordDojoKeiko({ date: '2026-12-18', durationMinutes: 90 });

  // "Close the browser": serialise, then reopen from the saved bytes.
  const reopened = await makeEnv({ backend: MemoryBackend.fromSnapshot(env.backend.snapshot()) });
  const s2 = reopened.service;
  assert.ok((await s2.listExercises()).some((e) => e.name === 'Custom drill' && e.isCustom));
  assert.equal((await s2.listExercises()).find((e) => e.id === 'ex-plank').isActive, false);
  assert.equal((await s2.listExercises()).length, SEED_EXERCISES.length + 1, 'seed does not run again');
  const settings = await s2.getSettings();
  assert.deepEqual(settings.defaultEquipment, ['bodyweight', 'shinai']);
  assert.equal(settings.defaultAvailableMinutes, 25);
  assert.equal((await s2.listOverrides())[0].notes, 'trip');
  assert.equal((await s2.listPlannedDojo())[0].id, dojo.id);
  assert.equal((await s2.listHistory()).length, 2);
  assert.equal((await s2.getStats()).count, 2);
  assert.equal((await s2.planForDate('2026-12-19')).plan.id, plan.id);
});

test('invalid records are handled safely and reported', async () => {
  const env = await makeEnv();
  const { backend, repo, service } = env;
  await backend.put('exercises', { id: 'bad-1', name: '', category: 'footwork' });
  await backend.put('exercises', { id: 'bad-2', name: 'Weird', category: 'not-a-category' });
  await backend.put('trainingSessions', { id: 'bad-3', date: 'yesterday', sessionType: 'home', status: 'completed' });
  await backend.put('trainingSessions', { id: 'bad-4', date: '2026-12-01', sessionType: 'home', status: 'exploded' });
  await backend.put('equipmentOverrides', { id: 'bad-5', startDate: '2026-12-10', endDate: '2026-12-01', availableEquipment: ['bodyweight'] });
  await backend.put('plannedDojoSessions', { id: 'bad-6', date: '2026-12-10', expectedIntensity: 9 });
  await backend.put('plannedDojoSessions', { id: 'ok-1', date: '2026-12-30' });
  const exercises = await service.listExercises();
  assert.equal(exercises.length, SEED_EXERCISES.length);
  assert.equal((await service.listHistory()).length, 0);
  assert.equal((await service.listOverrides()).length, 0);
  assert.deepEqual((await service.listPlannedDojo()).map((p) => p.id), ['ok-1'], 'valid siblings still load, with defaults applied');
  assert.equal((await service.listPlannedDojo())[0].status, 'planned');
  const rec = await service.buildRecommendation('2026-12-19', 20);
  assert.ok(rec.items.length > 0, 'engine still works with bad rows present');
  assert.ok(repo.warnings.length >= 6);
  assert.ok(repo.warnings.every((w) => w.store && w.error));
});

test('writes of invalid data are rejected with a clear error', async () => {
  const { service, repo } = await makeEnv();
  await assert.rejects(repo.save('trainingSessions', { date: '2026-02-30', sessionType: 'home' }), /date/);
  await assert.rejects(repo.save('plannedDojoSessions', { date: '2026-12-30', startTime: '25:99' }), /startTime/);
  await assert.rejects(service.planDojo({ date: '2026-12-30', expectedIntensity: 7 }), /expectedIntensity/);
  const { error } = normalizeRecord('exercises', 'not an object');
  assert.ok(error);
  assert.equal(normalizeRecord('nope', {}).error, 'unknown store nope');
});

test('unknown extra fields are preserved for forward compatibility', async () => {
  const { service, repo } = await makeEnv();
  await repo.backend.put('plannedDojoSessions', { id: 'x1', date: '2026-12-30', futureField: { a: 1 } });
  await service.updatePlannedDojo('x1', { notes: 'edited' });
  assert.deepEqual((await repo.backend.get('plannedDojoSessions', 'x1')).futureField, { a: 1 });
});

test('existing records survive the schema migration and gain defaults', async () => {
  // Data as written before schema versioning existed: no settings, no timestamps, missing fields.
  const legacy = new MemoryBackend();
  await legacy.put('exercises', { id: 'my-ex', name: 'My own drill', category: 'footwork', equipment: ['bodyweight'], isCustom: true });
  await legacy.put('trainingSessions', { id: 'old-1', date: '2026-11-01', sessionType: 'dojo', status: 'completed', actualDurationSeconds: 5400, notes: 'old keiko' });
  await legacy.put('plannedDojoSessions', { id: 'old-p', date: '2026-12-30', expectedDurationMinutes: 60 });
  await legacy.put('sessionExercises', { id: 'old-se', sessionId: 'old-1', exerciseNameSnapshot: 'Kihon', status: 'completed' });

  const { service, backend } = await makeEnv({ backend: legacy });
  const mine = (await service.listExercises()).find((e) => e.id === 'my-ex');
  assert.equal(mine.name, 'My own drill');
  assert.equal(mine.isActive, true, 'default filled in');
  assert.ok(mine.createdAt && mine.updatedAt, 'timestamps filled in');
  const [old] = await service.listHistory();
  assert.equal(old.id, 'old-1');
  assert.equal(old.notes, 'old keiko');
  assert.equal(old.actualDurationSeconds, 5400);
  assert.equal(old.intensity, 2);
  assert.equal(old.exercises[0].exerciseNameSnapshot, 'Kihon');
  assert.equal((await service.listPlannedDojo())[0].id, 'old-p');
  assert.equal((await backend.get('settings', 'settings')).schemaVersion, CURRENT_SCHEMA_VERSION);
  assert.equal((await service.listExercises()).length, SEED_EXERCISES.length + 1);
});

test('future migrations run in order, once, and keep existing records', async () => {
  const backend = new MemoryBackend();
  const clock = makeClock();
  const ran = [];
  const migrations = [
    { to: 1, async run() { ran.push(1); } },
    { to: 2, async run(b) { ran.push(2); for (const r of await b.getAll('exercises')) await b.put('exercises', { ...r, tags: [...(r.tags || []), 'migrated'] }); } },
    { to: 3, async run() { ran.push(3); } },
  ];
  await backend.put('exercises', { id: 'e1', name: 'Existing', category: 'footwork', tags: ['keep'] });
  await backend.put('settings', { id: 'settings', schemaVersion: 1 });
  const reached = await migrate(backend, { migrations, now: clock.now() });
  assert.equal(reached, 3);
  assert.deepEqual(ran, [2, 3], 'already-applied migrations are skipped');
  assert.deepEqual((await backend.get('exercises', 'e1')).tags, ['keep', 'migrated']);
  assert.equal((await backend.get('settings', 'settings')).schemaVersion, 3);
  await migrate(backend, { migrations, now: clock.now() });
  assert.deepEqual(ran, [2, 3], 'idempotent');
});

test('a failing migration stops without losing data or recording false progress', async () => {
  const backend = new MemoryBackend();
  await backend.put('exercises', { id: 'e1', name: 'Existing', category: 'footwork' });
  await backend.put('settings', { id: 'settings', schemaVersion: 1 });
  const migrations = [
    { to: 2, async run() {} },
    { to: 3, async run() { throw new Error('boom'); } },
  ];
  await assert.rejects(migrate(backend, { migrations, now: 't' }), /boom/);
  assert.equal((await backend.get('settings', 'settings')).schemaVersion, 2, 'progress recorded up to the last good step');
  assert.ok(await backend.get('exercises', 'e1'));
});

test('initialising twice never duplicates seed data or resets user changes', async () => {
  const env = await makeEnv();
  await env.service.setExerciseActive('ex-squats', false);
  const again = new Repository(env.backend, { now: makeClock('2027-01-01T00:00:00Z').now });
  await again.init();
  const rows = await again.list('exercises');
  assert.equal(rows.length, SEED_EXERCISES.length);
  assert.equal(rows.find((e) => e.id === 'ex-squats').isActive, false);
});
