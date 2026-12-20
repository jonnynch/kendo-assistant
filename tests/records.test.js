import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSessionExercises, summarizeActual } from '../src/core/records.js';
import { ServiceError } from '../src/data/service.js';
import { finishAll, makeEnv } from './helpers.js';

const D = '2026-12-19';

test('partial sessions retain individual exercise completion', async () => {
  const { service } = await makeEnv();
  const { plan, items } = await service.createPlan(D, { minutes: 30 });
  await service.startPlan(plan.id);
  const results = items.map((it, i) => ({
    planExerciseId: it.id,
    status: i === 0 ? 'completed' : i === 1 ? 'partial' : 'skipped',
    actualDurationSeconds: i === 0 ? it.targetDurationSeconds : 60,
    actualRepetitions: i === 1 ? 5 : it.targetRepetitions,
    notes: i === 1 ? 'knee felt tight' : '',
  }));
  const { session, sessionExercises } = await service.finishHomeSession(plan.id, { results, notes: 'cut short' });
  assert.equal(session.status, 'partial');
  assert.equal(session.sessionType, 'home');
  assert.equal(session.notes, 'cut short');
  assert.deepEqual(sessionExercises.map((e) => e.status).slice(0, 3), ['completed', 'partial', 'skipped']);
  assert.equal(sessionExercises[1].actualRepetitions, 5);
  assert.equal(sessionExercises[1].notes, 'knee felt tight');
  assert.equal(sessionExercises[2].actualDurationSeconds, 0);
  assert.equal(session.actualDurationSeconds, items[0].targetDurationSeconds + 60);
  assert.equal((await service.getPlan(plan.id)).plan.status, 'partial');
  const [stored] = await service.listHistory();
  assert.equal(stored.exercises.length, items.length);
  assert.equal(stored.exercises.filter((e) => e.status !== 'skipped').length, 2);
});

test('fully completed sessions are recorded as completed with the supplied duration', async () => {
  const { service } = await makeEnv();
  const { plan } = await service.createPlan(D, { minutes: 20 });
  const { session } = await finishAll(service, plan.id);
  assert.equal(session.status, 'completed');
  const again = await service.finishHomeSession(plan.id, { results: [] });
  assert.equal(again.session.id, session.id, 'finishing twice never creates a second session');
  assert.equal((await service.listHistory()).length, 1);
});

test('skipped sessions do not count as actual training', async () => {
  const { service } = await makeEnv();
  const a = await service.createPlan(D, { minutes: 20 });
  await service.skipPlan(a.plan.id);
  assert.equal((await service.getPlan(a.plan.id)).plan.status, 'skipped');
  const b = await service.createPlan('2026-12-20', { minutes: 20 });
  await service.startPlan(b.plan.id);
  const nothing = await service.finishHomeSession(b.plan.id, { results: [] });
  assert.equal(nothing.session, null);
  assert.equal((await service.getPlan(b.plan.id)).plan.status, 'skipped');
  await service.markRestDay('2026-12-21');
  assert.equal((await service.getPlan((await service.planForDate('2026-12-21')).plan.id)).plan.skipReason, 'rest');
  assert.equal((await service.getStats()).count, 0);
  assert.equal((await service.listHistory()).length, 0);
});

test('a rest day replaces an active plan, and a new plan can still be requested', async () => {
  const { service } = await makeEnv();
  const { plan } = await service.createPlan(D, { minutes: 20 });
  await service.markRestDay(D);
  assert.equal((await service.planForDate(D)).plan.id, plan.id);
  assert.equal((await service.planForDate(D)).plan.status, 'skipped');
  const another = await service.createPlan(D, { minutes: 15 });
  assert.equal((await service.planForDate(D)).plan.id, another.plan.id, 'latest active plan wins');
});

test('planned dojo sessions are not included in actual training statistics', async () => {
  const { service } = await makeEnv();
  await service.planDojo({ date: D, expectedDurationMinutes: 90, sessionType: 'keiko', expectedIntensity: 3 });
  await service.planDojo({ date: '2026-12-22', expectedDurationMinutes: 60 });
  const stats = await service.getStats();
  assert.equal(stats.count, 0);
  assert.equal(stats.totalSeconds, 0);
  assert.equal((await service.listHistory()).length, 0);
});

test('a completed dojo session counts exactly once and stays linked', async () => {
  const { service } = await makeEnv();
  const p = await service.planDojo({ date: D, startTime: '19:00', expectedDurationMinutes: 90, sessionType: 'jigeiko', expectedIntensity: 3 });
  const first = await service.completePlannedDojo(p.id, { actualDurationSeconds: 80 * 60, intensity: 2, notes: 'good keiko' });
  const second = await service.completePlannedDojo(p.id, {});
  assert.equal(second.id, first.id);
  assert.equal(first.sessionType, 'dojo');
  assert.equal(first.plannedDojoSessionId, p.id);
  assert.equal(first.actualDurationSeconds, 80 * 60);
  const stats = await service.getStats();
  assert.equal(stats.count, 1);
  assert.equal(stats.dojo.count, 1);
  assert.equal(stats.totalSeconds, 80 * 60);
  assert.equal((await service.upcomingDojo(D)).upcoming.length, 0, 'no longer shown as upcoming');
  assert.equal((await service.listHistory()).length, 1);
});

test('completing a planned session defaults to the expected duration and intensity', async () => {
  const { service } = await makeEnv();
  const p = await service.planDojo({ date: D, expectedDurationMinutes: 75, expectedIntensity: 2 });
  const s = await service.completePlannedDojo(p.id);
  assert.equal(s.actualDurationSeconds, 75 * 60);
  assert.equal(s.intensity, 2);
});

test('cancelled and rescheduled dojo sessions cannot be completed or double counted', async () => {
  const { service, repo } = await makeEnv();
  const a = await service.planDojo({ date: D, expectedDurationMinutes: 60 });
  await service.cancelDojo(a.id);
  await assert.rejects(service.completePlannedDojo(a.id), ServiceError);
  const b = await service.planDojo({ date: D, expectedDurationMinutes: 60 });
  const moved = await service.rescheduleDojo(b.id, { date: '2026-12-26', startTime: '10:00' });
  assert.equal((await repo.get('plannedDojoSessions', b.id)).status, 'rescheduled');
  assert.equal(moved.status, 'planned');
  assert.equal(moved.date, '2026-12-26');
  assert.equal(moved.rescheduledFromId, b.id);
  await assert.rejects(service.completePlannedDojo(b.id), ServiceError);
  assert.equal((await service.upcomingDojo(D)).upcoming.length, 1);
  assert.equal((await service.getStats()).count, 0);
});

test('planned sessions can be edited while planned only', async () => {
  const { service } = await makeEnv();
  const p = await service.planDojo({ date: D, expectedDurationMinutes: 60 });
  const edited = await service.updatePlannedDojo(p.id, { expectedDurationMinutes: 45, notes: 'grading prep', sessionType: 'grading' });
  assert.equal(edited.expectedDurationMinutes, 45);
  assert.equal(edited.sessionType, 'grading');
  await service.cancelDojo(p.id);
  await assert.rejects(service.updatePlannedDojo(p.id, { notes: 'x' }), ServiceError);
});

test('dojo keiko can be recorded at any time without a planned session', async () => {
  const { service } = await makeEnv();
  const s = await service.recordDojoKeiko({ date: '2026-12-17', durationMinutes: 105, intensity: 3, notes: 'visiting dojo' });
  assert.equal(s.plannedDojoSessionId, null);
  assert.equal(s.actualDurationSeconds, 105 * 60);
  await assert.rejects(service.recordDojoKeiko({ date: '2026-12-17', durationMinutes: 0 }));
  await assert.rejects(service.recordDojoKeiko({ date: 'nope', durationMinutes: 30 }));
  const stats = await service.getStats({ from: '2026-12-17', to: '2026-12-17' });
  assert.equal(stats.dojo.count, 1);
});

test('recorded dojo keiko and completed home training both feed later recommendations', async () => {
  const { service } = await makeEnv();
  const before = await service.buildRecommendation('2026-12-19', 30);
  await service.recordDojoKeiko({ date: '2026-12-18', durationMinutes: 100, intensity: 3 });
  const after = await service.buildRecommendation('2026-12-19', 30);
  assert.notEqual(before.meta.mode, after.meta.mode);
  assert.equal(after.meta.mode, 'recovery');
});

test('historical snapshots survive exercise edits and disabling', async () => {
  const { service } = await makeEnv();
  const { plan } = await service.createPlan(D, { minutes: 30 });
  const { sessionExercises } = await finishAll(service, plan.id);
  const target = sessionExercises[0];
  const original = { name: target.exerciseNameSnapshot, category: target.categorySnapshot, intensity: target.intensitySnapshot };
  await service.saveExercise({ id: target.exerciseId, name: 'Renamed', category: 'conditioning', intensity: 3 });
  await service.setExerciseActive(target.exerciseId, false);
  const [history] = await service.listHistory();
  const row = history.exercises.find((e) => e.id === target.id);
  assert.equal(row.exerciseNameSnapshot, original.name);
  assert.equal(row.categorySnapshot, original.category);
  assert.equal(row.intensitySnapshot, original.intensity);
  assert.notEqual(row.exerciseNameSnapshot, 'Renamed');
  assert.equal((await service.listExercises()).find((e) => e.id === target.exerciseId).name, 'Renamed');
});

test('custom exercises can be added, edited and disabled', async () => {
  const { service } = await makeEnv();
  const ex = await service.saveExercise({
    name: 'Tire strikes', category: 'technique', description: 'd', instructions: 'i', defaultDurationSeconds: 300,
    defaultRepetitions: 40, difficulty: 2, intensity: 3, equipment: ['shinai'], safetyNotes: 'careful', videoUrl: null,
  });
  assert.equal(ex.isCustom, true);
  assert.equal(ex.isActive, true);
  await service.saveExercise({ id: ex.id, name: 'Tire strikes (updated)' });
  assert.equal((await service.listExercises()).find((e) => e.id === ex.id).name, 'Tire strikes (updated)');
  await service.setExerciseActive(ex.id, false);
  assert.ok(!(await service.listExercises({ activeOnly: true })).some((e) => e.id === ex.id));
  const rec = await service.buildRecommendation(D, 45);
  assert.ok(rec.items.every((i) => i.exerciseId !== ex.id));
  await assert.rejects(service.saveExercise({ name: '', category: 'technique' }));
  await assert.rejects(service.saveExercise({ name: 'x', category: 'bogus' }));
});

test('plans can be customised, regenerated and started only in the right states', async () => {
  const { service } = await makeEnv();
  const pd = await service.createPlan(D, { minutes: 20 });
  const items = pd.items.map((i) => ({ exerciseId: i.exerciseId, phase: i.phase, targetDurationSeconds: i.targetDurationSeconds, targetRepetitions: i.targetRepetitions }));
  const edited = [items[items.length - 1], ...items.slice(0, -1)];
  edited[1] = { ...edited[1], targetDurationSeconds: 600, targetRepetitions: 99 };
  const custom = await service.savePlanItems(pd.plan.id, edited);
  assert.equal(custom.plan.status, 'customised');
  assert.equal(custom.items[0].exerciseId, items[items.length - 1].exerciseId);
  assert.equal(custom.items[1].targetDurationSeconds, 600);
  assert.equal(custom.plan.estimatedDurationSeconds, edited.reduce((a, i) => a + i.targetDurationSeconds, 0));
  const regen = await service.regeneratePlan(pd.plan.id, { minutes: 40 });
  assert.equal(regen.plan.status, 'recommended');
  assert.equal(regen.plan.availableMinutes, 40);
  assert.equal(regen.plan.variant, 1);
  await service.startPlan(pd.plan.id);
  await assert.rejects(service.savePlanItems(pd.plan.id, edited), ServiceError);
  await assert.rejects(service.regeneratePlan(pd.plan.id), ServiceError);
  await service.unstartPlan(pd.plan.id);
  await service.savePlanItems(pd.plan.id, edited);
});

test('summarizeActual ignores anything that is not completed or partial', () => {
  const rows = [
    { date: D, sessionType: 'home', status: 'completed', actualDurationSeconds: 600, intensity: 2 },
    { date: D, sessionType: 'dojo', status: 'partial', actualDurationSeconds: 1200, intensity: 3 },
    { date: D, sessionType: 'dojo', status: 'planned', actualDurationSeconds: 9999, intensity: 3 },
    { date: D, sessionType: 'home', status: 'skipped', actualDurationSeconds: 9999, intensity: 3 },
    { date: '2026-01-01', sessionType: 'home', status: 'completed', actualDurationSeconds: 300, intensity: 1 },
  ];
  const all = summarizeActual(rows);
  assert.equal(all.count, 3);
  assert.equal(all.totalSeconds, 2100);
  const ranged = summarizeActual(rows, { from: '2026-12-01', to: '2026-12-31' });
  assert.equal(ranged.count, 2);
  assert.equal(ranged.home.count, 1);
  assert.equal(ranged.dojo.count, 1);
});

// ---- intensity snapshot: progression only counts when it was actually prescribed ----
const progressed = { id: 'ex-p', name: 'Progressed', category: 'conditioning', intensity: 2, difficulty: 1, defaultRepetitions: 10, defaultDurationSeconds: 120, progressionLevel: 4 };
const done = (id) => [{ planExerciseId: id, status: 'completed', actualDurationSeconds: 120 }];
const recordedIntensity = (item, opts) => buildSessionExercises([item], done('i1'), new Map([[progressed.id, progressed]]), opts)[0].intensitySnapshot;

test('a stored intensity snapshot is recorded as prescribed, whatever the exercise looks like now', () => {
  assert.equal(recordedIntensity({ id: 'i1', exerciseId: 'ex-p', intensity: 2 }, { mode: 'normal' }), 2, 'prescribed on a light day, then progressed later');
  assert.equal(recordedIntensity({ id: 'i1', exerciseId: 'ex-p', intensity: 3 }, { mode: 'light' }), 3, 'the snapshot wins over the mode');
  assert.equal(recordedIntensity({ id: 'i1', exerciseId: 'ex-p', intensity: 1 }), 1);
});

test('older plan items without a snapshot follow the plan mode: progression counts only on normal and easy days', () => {
  const legacy = { id: 'i1', exerciseId: 'ex-p' };
  for (const mode of ['normal', 'easy']) assert.equal(recordedIntensity(legacy, { mode }), 3, mode);
  for (const mode of ['light', 'taper', 'recovery']) assert.equal(recordedIntensity(legacy, { mode }), 2, mode);
  assert.equal(recordedIntensity(legacy), 3, 'unknown mode keeps the previous behaviour');
  assert.equal(recordedIntensity({ ...legacy, intensity: null }, { mode: 'recovery' }), 2, 'null snapshot counts as missing');
  assert.equal(recordedIntensity({ ...legacy, intensity: 7 }, { mode: 'recovery' }), 2, 'invalid snapshot counts as missing');
});
