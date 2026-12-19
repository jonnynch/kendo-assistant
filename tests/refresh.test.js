import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays } from '../src/core/dates.js';
import { exerciseIsCompatible } from '../src/core/equipment.js';
import { DATE, exById, finishAll, makeEnv } from './helpers.js';

const TOMORROW = addDays(DATE, 1);
const PLAN_STORES = ['trainingPlans', 'planExercises'];

/** A fresh environment with a 30-minute recommended plan for DATE. */
async function setup() {
  const env = await makeEnv();
  const created = await env.service.createPlan(DATE, { minutes: 30 });
  return { ...env, created };
}

/** Records every write to the plan stores, so "no regeneration" can be asserted exactly. */
function spyOnPlanWrites(repo) {
  const writes = [];
  const { save, remove } = repo;
  repo.save = (store, data) => { if (PLAN_STORES.includes(store)) writes.push(`save ${store}`); return save.call(repo, store, data); };
  repo.remove = (store, id) => { if (PLAN_STORES.includes(store)) writes.push(`remove ${store}`); return remove.call(repo, store, id); };
  return writes;
}

const exerciseIds = (pd) => pd.items.map((i) => i.exerciseId);
const itemIds = (pd) => pd.items.map((i) => i.id);

// ---------- planned dojo sessions ----------

test('adding a dojo session today turns the recommendation into a light preparation session', async () => {
  const { service, created } = await setup();
  assert.equal(created.plan.mode, 'normal');

  await service.planDojo({ date: DATE, startTime: '19:00', expectedDurationMinutes: 60 });
  const pd = await service.refreshRecommendation(DATE);

  assert.equal(pd.plan.id, created.plan.id, 'the same plan is updated in place, not duplicated');
  assert.equal(pd.plan.status, 'recommended');
  assert.equal(pd.plan.mode, 'light');
  assert.match(pd.plan.recommendationReason, /planned for today at 19:00/);
  assert.ok(pd.plan.estimatedDurationSeconds <= 20 * 60, 'light sessions are capped at 20 minutes');
  assert.notDeepEqual(exerciseIds(pd), exerciseIds(created));
  assert.equal((await service.planForDate(DATE)).plan.mode, 'light', 'the stored plan, not just the return value, changed');
});

test('adding a demanding dojo session tomorrow tapers today', async () => {
  const { service, created } = await setup();

  await service.planDojo({ date: TOMORROW, expectedDurationMinutes: 90, expectedIntensity: 3 });
  const pd = await service.refreshRecommendation(DATE);

  assert.equal(pd.plan.id, created.plan.id);
  assert.equal(pd.plan.mode, 'taper');
  assert.match(pd.plan.recommendationReason, /demanding dojo session is planned for tomorrow/);
});

test('a light dojo session tomorrow does not change today', async () => {
  const { service, repo } = await setup();
  const writes = spyOnPlanWrites(repo);

  await service.planDojo({ date: TOMORROW, expectedDurationMinutes: 30, expectedIntensity: 1 });
  const pd = await service.refreshRecommendation(DATE);

  assert.equal(pd.plan.mode, 'normal');
  assert.deepEqual(writes, []);
});

test('editing a planned session refreshes the recommendation', async () => {
  const { service } = await setup();
  const dojo = await service.planDojo({ date: DATE, expectedDurationMinutes: 60 });
  const before = await service.refreshRecommendation(DATE);
  assert.doesNotMatch(before.plan.recommendationReason, /at 18:30/);

  await service.updatePlannedDojo(dojo.id, { startTime: '18:30' });
  const after = await service.refreshRecommendation(DATE);
  assert.match(after.plan.recommendationReason, /planned for today at 18:30/);

  // Making tomorrow's session demanding while today has none also counts as an edit.
  const other = await service.planDojo({ date: addDays(DATE, 3), expectedDurationMinutes: 30, expectedIntensity: 1 });
  await service.cancelDojo(dojo.id);
  assert.equal((await service.refreshRecommendation(DATE)).plan.mode, 'normal');
  await service.updatePlannedDojo(other.id, { date: TOMORROW, expectedDurationMinutes: 90, expectedIntensity: 3 });
  assert.equal((await service.refreshRecommendation(DATE)).plan.mode, 'taper');
});

test('cancelling a planned session restores the original recommendation', async () => {
  const { service, created } = await setup();
  const dojo = await service.planDojo({ date: DATE, expectedDurationMinutes: 60 });
  assert.equal((await service.refreshRecommendation(DATE)).plan.mode, 'light');

  await service.cancelDojo(dojo.id);
  const pd = await service.refreshRecommendation(DATE);

  assert.equal(pd.plan.mode, 'normal');
  assert.deepEqual(exerciseIds(pd), exerciseIds(created), 'same inputs as before, so the same recommendation');
  assert.equal(pd.plan.recommendationReason, created.plan.recommendationReason);
});

test('rescheduling a session away from today and back refreshes each time', async () => {
  const { service } = await setup();
  const dojo = await service.planDojo({ date: DATE, expectedDurationMinutes: 60 });
  assert.equal((await service.refreshRecommendation(DATE)).plan.mode, 'light');

  const moved = await service.rescheduleDojo(dojo.id, { date: addDays(DATE, 4) });
  assert.equal((await service.refreshRecommendation(DATE)).plan.mode, 'normal', 'the original is rescheduled, so it no longer counts');

  await service.rescheduleDojo(moved.id, { date: DATE });
  assert.equal((await service.refreshRecommendation(DATE)).plan.mode, 'light');
});

test('rescheduling a demanding session from tomorrow to a later day removes the taper', async () => {
  const { service } = await setup();
  const dojo = await service.planDojo({ date: TOMORROW, expectedDurationMinutes: 90, expectedIntensity: 3 });
  assert.equal((await service.refreshRecommendation(DATE)).plan.mode, 'taper');

  await service.rescheduleDojo(dojo.id, { date: addDays(DATE, 3) });
  assert.equal((await service.refreshRecommendation(DATE)).plan.mode, 'normal');
});

// ---------- temporary equipment ----------

test('adding temporary equipment refreshes to equipment-compatible exercises, and removing it restores them', async () => {
  const { service, created } = await setup();
  assert.ok(created.items.some((i) => !exerciseIsCompatible(exById(i.exerciseId), ['bodyweight'])), 'baseline uses kit that a bodyweight-only trip lacks');

  const o = await service.addOverride({ startDate: DATE, endDate: addDays(DATE, 2), availableEquipment: ['bodyweight'] });
  const travelling = await service.refreshRecommendation(DATE);
  assert.deepEqual(travelling.plan.equipment, ['bodyweight']);
  assert.ok(travelling.items.length > 0);
  for (const i of travelling.items) assert.ok(exerciseIsCompatible(exById(i.exerciseId), ['bodyweight']), `${i.exerciseId} needs equipment that is unavailable`);
  assert.match(travelling.plan.recommendationReason, /temporary override until/);

  await service.removeOverride(o.id);
  const home = await service.refreshRecommendation(DATE);
  assert.deepEqual(home.plan.equipment, created.plan.equipment);
  assert.deepEqual(exerciseIds(home), exerciseIds(created));
});

test('changing the equipment or end date of an override refreshes the recommendation', async () => {
  const { service } = await setup();
  const o = await service.addOverride({ startDate: DATE, endDate: addDays(DATE, 2), availableEquipment: ['bodyweight'] });
  await service.refreshRecommendation(DATE);

  await service.updateOverride(o.id, { endDate: addDays(DATE, 5) });
  const longer = await service.refreshRecommendation(DATE);
  assert.match(longer.plan.recommendationReason, new RegExp(`until ${addDays(DATE, 5)}`));

  await service.updateOverride(o.id, { availableEquipment: ['bodyweight', 'shinai'] });
  const withShinai = await service.refreshRecommendation(DATE);
  assert.deepEqual(withShinai.plan.equipment, ['bodyweight', 'shinai']);
  assert.ok(withShinai.items.every((i) => exerciseIsCompatible(exById(i.exerciseId), ['bodyweight', 'shinai'])));
});

test('ending an override ("I\'m back") and moving its dates off today both refresh', async () => {
  const { service, created } = await setup();
  const o = await service.addOverride({ startDate: DATE, endDate: addDays(DATE, 9), availableEquipment: ['bodyweight'] });
  assert.deepEqual((await service.refreshRecommendation(DATE)).plan.equipment, ['bodyweight']);

  await service.endOverride(o.id, DATE); // removes it: it would have started after its own last day
  assert.deepEqual(exerciseIds(await service.refreshRecommendation(DATE)), exerciseIds(created));

  const later = await service.addOverride({ startDate: DATE, endDate: null, availableEquipment: ['bodyweight'] });
  assert.deepEqual((await service.refreshRecommendation(DATE)).plan.equipment, ['bodyweight']);
  await service.updateOverride(later.id, { startDate: addDays(DATE, 3) });
  assert.deepEqual(exerciseIds(await service.refreshRecommendation(DATE)), exerciseIds(created), 'a future-dated override no longer applies today');
});

test('a changed default equipment setting also refreshes the recommendation', async () => {
  const { service } = await setup();
  await service.updateSettings({ defaultEquipment: ['bodyweight'] });
  const pd = await service.refreshRecommendation(DATE);
  assert.deepEqual(pd.plan.equipment, ['bodyweight']);
  assert.ok(pd.items.every((i) => exerciseIsCompatible(exById(i.exerciseId), ['bodyweight'])));
});

// ---------- plans that must never be rewritten ----------

test('a customised plan is never overwritten', async () => {
  const { service, repo, created } = await setup();
  const custom = created.items.slice(0, 3).map((i) => ({ ...i }));
  const saved = await service.savePlanItems(created.plan.id, custom);
  assert.equal(saved.plan.status, 'customised');
  const writes = spyOnPlanWrites(repo);

  await service.planDojo({ date: DATE, expectedDurationMinutes: 60 });
  await service.addOverride({ startDate: DATE, endDate: null, availableEquipment: ['bodyweight'] });
  const pd = await service.refreshRecommendation(DATE);

  assert.equal(pd.plan.status, 'customised');
  assert.deepEqual(itemIds(pd), itemIds(saved), 'same plan item records');
  assert.deepEqual(exerciseIds(pd), exerciseIds(saved));
  assert.equal(pd.plan.objective, saved.plan.objective);
  assert.deepEqual(writes, []);
});

test('a plan being edited on screen is left alone', async () => {
  const { service, repo, created } = await setup();
  await service.planDojo({ date: DATE, expectedDurationMinutes: 60 });
  const writes = spyOnPlanWrites(repo);

  const pd = await service.refreshRecommendation(DATE, { skipPlanId: created.plan.id });
  assert.equal(pd.plan.mode, 'normal');
  assert.deepEqual(writes, []);

  assert.equal((await service.refreshRecommendation(DATE)).plan.mode, 'light', 'refreshed once editing ends');
});

test('a started plan is never changed, including its timers and progress', async () => {
  const { service, repo, created } = await setup();
  await service.startPlan(created.plan.id);
  const first = created.items[0];
  await service.startActivityTimer(created.plan.id, first.id, { at: 1000 });
  await service.pauseActivityTimer(created.plan.id, first.id, { at: 5000 });
  const before = await service.getPlan(created.plan.id);
  const writes = spyOnPlanWrites(repo);

  await service.planDojo({ date: DATE, expectedDurationMinutes: 60 });
  await service.addOverride({ startDate: DATE, endDate: null, availableEquipment: ['bodyweight'] });
  const pd = await service.refreshRecommendation(DATE);

  assert.equal(pd.plan.status, 'started');
  assert.deepEqual(pd.items, before.items, 'items, timers and progress are untouched');
  assert.deepEqual(pd.plan, before.plan);
  assert.deepEqual(writes, []);
});

test('completed and partial plans, and their recorded sessions, are never changed', async () => {
  for (const status of ['completed', 'partial']) {
    const { service, repo, created } = await setup();
    await service.startPlan(created.plan.id);
    const { session } = await finishAll(service, created.plan.id, status);
    const before = await service.getPlan(created.plan.id);
    const history = await service.listHistory();
    const writes = spyOnPlanWrites(repo);

    await service.planDojo({ date: DATE, expectedDurationMinutes: 60 });
    await service.addOverride({ startDate: DATE, endDate: null, availableEquipment: ['bodyweight'] });
    const pd = await service.refreshRecommendation(DATE);

    assert.equal(pd.plan.status, status);
    assert.deepEqual(pd.items, before.items);
    assert.deepEqual(pd.session, before.session);
    assert.equal(pd.session.id, session.id);
    assert.deepEqual(await service.listHistory(), history);
    assert.deepEqual(writes, [], status);
  }
});

test('a skipped plan or rest day is not regenerated', async () => {
  const { service, repo } = await setup();
  await service.markRestDay(DATE);
  const writes = spyOnPlanWrites(repo);

  await service.planDojo({ date: DATE, expectedDurationMinutes: 60 });
  const pd = await service.refreshRecommendation(DATE);

  assert.equal(pd.plan.status, 'skipped');
  assert.deepEqual(writes, []);
});

test('a date with no plan stays empty: refreshing never creates one', async () => {
  const { service } = await setup();
  assert.equal(await service.refreshRecommendation(TOMORROW), null);
  assert.equal(await service.planForDate(TOMORROW), null);
});

// ---------- no unnecessary regeneration ----------

test('unchanged inputs do not regenerate: no plan or item is written', async () => {
  const { service, repo, created } = await setup();
  const writes = spyOnPlanWrites(repo);

  for (let n = 0; n < 3; n++) assert.deepEqual(itemIds(await service.refreshRecommendation(DATE)), itemIds(created));

  assert.deepEqual(writes, []);
  assert.equal((await service.planForDate(DATE)).plan.updatedAt, created.plan.updatedAt);
});

test('inputs that do not affect the recommendation do not regenerate it', async () => {
  const { service, repo, created } = await setup();
  const dojo = await service.planDojo({ date: addDays(DATE, 5), expectedDurationMinutes: 90, expectedIntensity: 3 });
  await service.refreshRecommendation(DATE);
  const writes = spyOnPlanWrites(repo);

  await service.updatePlannedDojo(dojo.id, { notes: 'bring spare tenugui' }); // notes are not an engine input
  await service.planDojo({ date: DATE, expectedDurationMinutes: 60 }); // starts the light mode...
  await service.cancelDojo((await service.listPlannedDojo()).find((p) => p.date === DATE).id); // ...and undoes it
  await service.addOverride({ startDate: addDays(DATE, 10), endDate: null, availableEquipment: ['bodyweight'] }); // future only
  const pd = await service.refreshRecommendation(DATE);

  assert.deepEqual(itemIds(pd), itemIds(created));
  assert.deepEqual(writes, [], 'the plan was not rewritten');
});

test('refreshing after a change is idempotent', async () => {
  const { service, repo } = await setup();
  await service.planDojo({ date: DATE, expectedDurationMinutes: 60 });
  const first = await service.refreshRecommendation(DATE);
  const writes = spyOnPlanWrites(repo);

  const second = await service.refreshRecommendation(DATE);
  assert.deepEqual(itemIds(second), itemIds(first));
  assert.deepEqual(writes, []);
});

// ---------- manual regeneration ----------

test('manual regeneration still works and bumps the variant', async () => {
  const { service, created } = await setup();
  const regenerated = await service.regeneratePlan(created.plan.id);
  assert.equal(regenerated.plan.id, created.plan.id);
  assert.equal(regenerated.plan.variant, 1);
  assert.equal(regenerated.plan.status, 'recommended');
  assert.notDeepEqual(exerciseIds(regenerated), exerciseIds(created), 'a new variant picks different exercises');
});

test('manual regeneration is not undone by the automatic refresh', async () => {
  const { service, repo, created } = await setup();
  const regenerated = await service.regeneratePlan(created.plan.id);
  const writes = spyOnPlanWrites(repo);

  const pd = await service.refreshRecommendation(DATE);
  assert.equal(pd.plan.variant, 1);
  assert.deepEqual(itemIds(pd), itemIds(regenerated));
  assert.deepEqual(writes, []);

  // After a real input change the refresh keeps the chosen variant and the chosen minutes.
  await service.planDojo({ date: TOMORROW, expectedDurationMinutes: 90, expectedIntensity: 3 });
  const tapered = await service.refreshRecommendation(DATE);
  assert.equal(tapered.plan.variant, 1);
  assert.equal(tapered.plan.availableMinutes, 30);
  assert.equal(tapered.plan.mode, 'taper');
});

test('manual regeneration of a customised plan still replaces it on request', async () => {
  const { service, created } = await setup();
  await service.savePlanItems(created.plan.id, created.items.slice(0, 2));
  const pd = await service.regeneratePlan(created.plan.id, { bumpVariant: false });
  assert.equal(pd.plan.status, 'recommended');
  assert.deepEqual(exerciseIds(pd), exerciseIds(created));
});

// ---------- other engine inputs ----------

test('recorded training load and the exercise library also refresh an untouched recommendation', async () => {
  const { service, created } = await setup();

  await service.recordDojoKeiko({ date: DATE, durationMinutes: 120, intensity: 3 });
  const tired = await service.refreshRecommendation(DATE);
  assert.equal(tired.plan.id, created.plan.id);
  assert.equal(tired.plan.mode, 'recovery');

  const used = tired.items.find((i) => i.phase === 'main').exerciseId;
  await service.setExerciseActive(used, false);
  const pd = await service.refreshRecommendation(DATE);
  assert.ok(!exerciseIds(pd).includes(used), 'a deactivated exercise does not linger in the plan');
});
