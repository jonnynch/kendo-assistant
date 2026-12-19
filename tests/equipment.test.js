import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getEffectiveEquipment, findOverlap, exerciseIsCompatible } from '../src/core/equipment.js';
import { recommend } from '../src/core/engine.js';
import { OverlapError } from '../src/data/service.js';
import { ALL, baseInput, finishAll, itemExercises, makeEnv } from './helpers.js';

const ov = (startDate, endDate, availableEquipment = ['bodyweight'], extra = {}) => ({
  id: `ov-${startDate}`, startDate, endDate, availableEquipment, createdAt: '2026-01-01T00:00:00Z', ...extra,
});

test('default equipment is used when no override is active', () => {
  const r = getEffectiveEquipment('2026-12-19', ALL, []);
  assert.equal(r.source, 'default');
  assert.deepEqual(r.equipment, ALL);
  assert.equal(r.override, null);
});

test('an active override replaces defaults for its date range, inclusive of both ends', () => {
  const o = [ov('2026-12-19', '2026-12-23')];
  for (const d of ['2026-12-19', '2026-12-21', '2026-12-23']) {
    const r = getEffectiveEquipment(d, ALL, o);
    assert.equal(r.source, 'override', d);
    assert.deepEqual(r.equipment, ['bodyweight']);
  }
  assert.equal(getEffectiveEquipment('2026-12-18', ALL, o).source, 'default');
  assert.equal(getEffectiveEquipment('2026-12-24', ALL, o).source, 'default', 'returns to normal automatically');
});

test('future overrides only apply on relevant dates', () => {
  const o = [ov('2027-01-10', '2027-01-20')];
  assert.equal(getEffectiveEquipment('2026-12-19', ALL, o).source, 'default');
  assert.equal(getEffectiveEquipment('2027-01-15', ALL, o).source, 'override');
});

test('expired overrides are ignored', () => {
  const o = [ov('2026-11-01', '2026-11-10')];
  assert.deepEqual(getEffectiveEquipment('2026-12-19', ALL, o).equipment, ALL);
});

test('open-ended overrides apply from their start date onward', () => {
  const o = [ov('2026-12-01', null)];
  assert.equal(getEffectiveEquipment('2026-11-30', ALL, o).source, 'default');
  assert.equal(getEffectiveEquipment('2030-01-01', ALL, o).source, 'override');
});

test('bodyweight is always present even if an override omits it', () => {
  assert.deepEqual(getEffectiveEquipment('2026-12-19', ALL, [ov('2026-12-19', null, ['shinai'])]).equipment, ['bodyweight', 'shinai']);
});

test('overlapping overrides resolve deterministically if they exist in stored data', () => {
  const a = ov('2026-12-01', '2026-12-31', ['bodyweight', 'shinai']);
  const b = ov('2026-12-15', '2026-12-20', ['bodyweight']);
  const forward = getEffectiveEquipment('2026-12-18', ALL, [a, b]);
  const backward = getEffectiveEquipment('2026-12-18', ALL, [b, a]);
  assert.equal(forward.override.id, backward.override.id);
  assert.equal(forward.override.id, b.id, 'latest start date wins');
});

test('the recommendation engine uses the override and returns to normal afterwards', () => {
  const overrides = [ov('2026-12-19', '2026-12-21')];
  const travelling = recommend(baseInput({ overrides, date: '2026-12-20' }));
  assert.deepEqual(travelling.equipment, ['bodyweight']);
  assert.equal(travelling.equipmentSource, 'override');
  assert.ok(itemExercises(travelling).every((e) => e.equipment.every((q) => q === 'bodyweight')));
  assert.match(travelling.reason, /temporary override until 2026-12-21/);
  const home = recommend(baseInput({ overrides, date: '2026-12-22' }));
  assert.deepEqual(home.equipment, ALL);
  assert.ok(itemExercises(home).some((e) => e.equipment.includes('shinai')));
});

test('exercise compatibility', () => {
  assert.ok(exerciseIsCompatible({ equipment: ['bodyweight'] }, ['bodyweight']));
  assert.ok(!exerciseIsCompatible({ equipment: ['shinai'] }, ['bodyweight']));
  assert.ok(exerciseIsCompatible({ equipment: [] }, ['bodyweight']));
});

test('service: overrides never change the default equipment settings', async () => {
  const { service } = await makeEnv();
  const before = (await service.getSettings()).defaultEquipment;
  const o = await service.addOverride({ startDate: '2026-12-19', endDate: '2026-12-25', availableEquipment: ['bodyweight'], notes: 'Tokyo trip' });
  assert.deepEqual((await service.getSettings()).defaultEquipment, before);
  assert.deepEqual((await service.effectiveEquipment('2026-12-20')).equipment, ['bodyweight']);
  assert.deepEqual((await service.effectiveEquipment('2026-12-26')).equipment, ALL);
  assert.equal(o.notes, 'Tokyo trip');
});

test('service: clearing an override restores defaults', async () => {
  const { service } = await makeEnv();
  const o = await service.addOverride({ startDate: '2026-12-19', availableEquipment: ['bodyweight'] });
  assert.equal((await service.effectiveEquipment('2026-12-20')).source, 'override');
  await service.removeOverride(o.id);
  assert.equal((await service.effectiveEquipment('2026-12-20')).source, 'default');
  assert.deepEqual((await service.effectiveEquipment('2026-12-20')).equipment, ALL);
});

test('service: "I\'m back" ends an override the day before', async () => {
  const { service } = await makeEnv();
  const o = await service.addOverride({ startDate: '2026-12-15', availableEquipment: ['bodyweight'] });
  await service.endOverride(o.id, '2026-12-19');
  assert.equal((await service.effectiveEquipment('2026-12-18')).source, 'override');
  assert.equal((await service.effectiveEquipment('2026-12-19')).source, 'default');
  const same = await service.addOverride({ startDate: '2027-02-01', availableEquipment: ['bodyweight'] });
  await service.endOverride(same.id, '2027-02-01');
  assert.equal((await service.listOverrides()).some((x) => x.id === same.id), false, 'an override that never took effect is removed');
});

test('service: overlapping overrides are rejected deterministically', async () => {
  const { service } = await makeEnv();
  const first = await service.addOverride({ startDate: '2026-12-19', endDate: '2026-12-25', availableEquipment: ['bodyweight'] });
  await assert.rejects(service.addOverride({ startDate: '2026-12-25', endDate: '2026-12-30', availableEquipment: ['bodyweight'] }), OverlapError);
  await assert.rejects(service.addOverride({ startDate: '2026-12-01', availableEquipment: ['bodyweight'] }), OverlapError, 'open-ended overlaps');
  await service.addOverride({ startDate: '2026-12-26', endDate: '2026-12-30', availableEquipment: ['bodyweight'] });
  await assert.rejects(service.updateOverride(first.id, { endDate: '2026-12-27' }), OverlapError);
  await service.updateOverride(first.id, { endDate: '2026-12-22' });
  assert.equal((await service.listOverrides()).length, 2);
  assert.ok(findOverlap({ startDate: '2026-12-20', endDate: null }, await service.listOverrides()));
});

test('service: invalid override dates are rejected', async () => {
  const { service } = await makeEnv();
  await assert.rejects(service.addOverride({ startDate: '2026-12-20', endDate: '2026-12-19', availableEquipment: ['bodyweight'] }), /before the start/);
  await assert.rejects(service.addOverride({ startDate: 'tomorrow', availableEquipment: ['bodyweight'] }));
});

test('historical sessions remain unchanged when overrides are added, edited or removed', async () => {
  const { service } = await makeEnv();
  const { plan } = await service.createPlan('2026-12-10', { minutes: 25 });
  const { session, sessionExercises } = await finishAll(service, plan.id);
  const snapshot = JSON.stringify(await service.listHistory());
  const o = await service.addOverride({ startDate: '2026-12-01', endDate: '2026-12-31', availableEquipment: ['bodyweight'] });
  await service.updateOverride(o.id, { availableEquipment: ['bodyweight', 'shinai'] });
  assert.equal(JSON.stringify(await service.listHistory()), snapshot);
  await service.removeOverride(o.id);
  assert.equal(JSON.stringify(await service.listHistory()), snapshot);
  assert.ok(session && sessionExercises.length > 0);
});
