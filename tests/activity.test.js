import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ServiceError } from '../src/data/service.js';
import { makeEnv } from './helpers.js';

const D = '2026-12-19';
const T0 = 5_000_000;
const S = 1000;

async function started(minutes = 30) {
  const env = await makeEnv();
  const { plan } = await env.service.createPlan(D, { minutes });
  await env.service.startPlan(plan.id);
  const get = async () => (await env.service.getPlan(plan.id)).items;
  return { ...env, plan, get };
}

test('timer flow persists: start, pause, resume, reset', async () => {
  const { service, plan, get } = await started();
  const [a] = await get();
  assert.equal(a.timer, null, 'stopped while the user reviews instructions');
  await service.startActivityTimer(plan.id, a.id, { at: T0 });
  assert.equal((await get())[0].timer.status, 'running');
  await service.pauseActivityTimer(plan.id, a.id, { at: T0 + 20 * S });
  const paused = (await get())[0].timer;
  assert.equal(paused.status, 'paused');
  assert.equal(paused.accumulatedMs, 20 * S);
  await service.resumeActivityTimer(plan.id, a.id, { at: T0 + 100 * S });
  assert.equal((await get())[0].timer.status, 'running');
  await service.resetActivityTimer(plan.id, a.id);
  assert.equal((await get())[0].timer, null);
  await assert.rejects(service.resumeActivityTimer(plan.id, a.id, { at: T0 }), (e) => e instanceof ServiceError, 'cannot resume a stopped timer');
});

test('only one timer runs at a time', async () => {
  const { service, plan, get } = await started();
  const [a, b] = await get();
  await service.startActivityTimer(plan.id, a.id, { at: T0 });
  await service.startActivityTimer(plan.id, b.id, { at: T0 + 30 * S });
  const [a2, b2] = await get();
  assert.equal(a2.timer.status, 'paused');
  assert.equal(a2.timer.accumulatedMs, 30 * S, 'the first keeps its time');
  assert.equal(b2.timer.status, 'running');
  assert.equal([a2, b2].filter((i) => i.timer && i.timer.status === 'running').length, 1);
});

test('timer state survives a reload and stays accurate after a long background period', async () => {
  const env = await started();
  const [a] = await env.get();
  await env.service.startActivityTimer(env.plan.id, a.id, { at: T0 });
  const { MemoryBackend } = await import('../src/data/backends.js');
  const reopened = await makeEnv({ backend: MemoryBackend.fromSnapshot(env.backend.snapshot()) });
  const items = (await reopened.service.getPlan(env.plan.id)).items;
  const { timerView } = await import('../src/core/timer.js');
  const v = timerView(items[0].timer, items[0].targetDurationSeconds, T0 + 10 * 60 * S);
  assert.equal(v.elapsedMs, 10 * 60 * S);
  assert.equal(v.phase, 'finished');
  assert.equal((await reopened.service.planForDate(D)).plan.status, 'started', 'session still in progress');
});

test('reaching the target never completes or advances anything', async () => {
  const { service, plan, get } = await started();
  const [a] = await get();
  await service.startActivityTimer(plan.id, a.id, { at: T0 });
  await service.acknowledgeTimerAlert(plan.id, a.id, { at: T0 + a.targetDurationSeconds * S + S });
  const items = await get();
  assert.equal(items[0].progress, null, 'no automatic completion');
  assert.equal(items[0].timer.status, 'running', 'keeps running past the target');
  assert.ok(items[0].timer.alertedAtMs);
  assert.equal((await service.getPlan(plan.id)).plan.status, 'started');
});

test('early completion records the elapsed time; explicit values override it', async () => {
  const { service, plan, get } = await started();
  const [a, b] = await get();
  await service.startActivityTimer(plan.id, a.id, { at: T0 });
  const p = await service.completeActivity(plan.id, a.id, { at: T0 + 47 * S });
  assert.equal(p.status, 'completed');
  assert.equal(p.actualDurationSeconds, 47);
  assert.ok(47 < a.targetDurationSeconds, 'finished early');
  assert.equal(p.actualRepetitions, a.targetRepetitions, 'reps default to the target');
  assert.equal((await get())[0].timer, null, 'timer is cleared on completion');
  const q = await service.completeActivity(plan.id, b.id, { status: 'partial', actualDurationSeconds: 90, actualRepetitions: 4, at: T0 });
  assert.deepEqual([q.status, q.actualDurationSeconds, q.actualRepetitions], ['partial', 90, 4]);
});

test('going past the target is recorded as the real, longer time', async () => {
  const { service, plan, get } = await started();
  const [a] = await get();
  await service.startActivityTimer(plan.id, a.id, { at: T0 });
  const p = await service.completeActivity(plan.id, a.id, { at: T0 + (a.targetDurationSeconds + 45) * S });
  assert.equal(p.actualDurationSeconds, a.targetDurationSeconds + 45);
});

test('skipping works at any time, with or without a running timer, and can be undone', async () => {
  const { service, plan, get } = await started();
  const [a, b] = await get();
  await service.skipActivity(plan.id, a.id); // never started
  await service.startActivityTimer(plan.id, b.id, { at: T0 });
  await service.skipActivity(plan.id, b.id); // timer running
  const items = await get();
  assert.deepEqual(items.slice(0, 2).map((i) => i.progress.status), ['skipped', 'skipped']);
  assert.equal(items[1].timer, null);
  assert.equal(items[1].progress.actualDurationSeconds, 0);
  await assert.rejects(service.startActivityTimer(plan.id, a.id, { at: T0 }), /already finished/);
  await service.reopenActivity(plan.id, a.id);
  assert.equal((await get())[0].progress, null);
});

test('rep-only activities show reps and refuse a timer', async () => {
  const { service, plan, get, repo } = await started();
  const [a] = await get();
  await repo.save('exercises', { id: a.exerciseId, repsOnly: true, defaultRepetitions: a.targetRepetitions || 10 });
  await repo.save('planExercises', { id: a.id, targetRepetitions: a.targetRepetitions || 10 });
  await assert.rejects(service.startActivityTimer(plan.id, a.id, { at: T0 }), (e) => e.code === 'no-timer');
  const p = await service.completeActivity(plan.id, a.id, { actualRepetitions: 12, at: T0 });
  assert.equal(p.actualRepetitions, 12);
  assert.equal(p.status, 'completed');
});

test('finishing a session records timed progress as ordinary session records', async () => {
  const { service, plan, get } = await started();
  const items = await get();
  await service.startActivityTimer(plan.id, items[0].id, { at: T0 });
  await service.completeActivity(plan.id, items[0].id, { at: T0 + 100 * S });
  await service.completeActivity(plan.id, items[1].id, { status: 'partial', actualDurationSeconds: 30, actualRepetitions: 3 });
  await service.startActivityTimer(plan.id, items[2].id, { at: T0 }); // timer left running, never completed
  const { session, sessionExercises } = await service.finishHomeSession(plan.id, { results: [], actualDurationSeconds: 1500 });
  assert.equal(session.status, 'partial');
  assert.equal(session.actualDurationSeconds, 1500);
  assert.deepEqual(sessionExercises.slice(0, 3).map((e) => e.status), ['completed', 'partial', 'skipped'], 'a running timer alone never counts as done');
  assert.equal(sessionExercises[0].actualDurationSeconds, 100);
  assert.equal(sessionExercises[1].actualRepetitions, 3);
  assert.ok(sessionExercises.slice(2).every((e) => e.status === 'skipped' && e.actualDurationSeconds === 0));
  for (const e of sessionExercises) {
    assert.ok(e.exerciseNameSnapshot && ['completed', 'partial', 'skipped'].includes(e.status));
    assert.equal(e.progress, undefined, 'no timer fields leak into history');
  }
  const [h] = await service.listHistory();
  assert.equal(h.exercises.length, items.length);
  assert.equal((await get()).every((i) => !i.timer), true, 'timers cleared once the session ends');
});

test('explicit results still work as before and win over stored progress', async () => {
  const { service, plan, get } = await started();
  const items = await get();
  await service.skipActivity(plan.id, items[0].id);
  const results = [{ planExerciseId: items[0].id, status: 'completed', actualDurationSeconds: 60, actualRepetitions: null }];
  const { sessionExercises } = await service.finishHomeSession(plan.id, { results });
  assert.equal(sessionExercises[0].status, 'completed');
});

test('going back to the plan clears activity progress and timers; skipping the session clears timers', async () => {
  const a = await started();
  const [i] = await a.get();
  await a.service.startActivityTimer(a.plan.id, i.id, { at: T0 });
  await a.service.completeActivity(a.plan.id, i.id);
  await a.service.unstartPlan(a.plan.id);
  assert.ok((await a.get()).every((x) => !x.progress && !x.timer));
  await a.service.startPlan(a.plan.id);
  const [j] = await a.get();
  await a.service.startActivityTimer(a.plan.id, j.id, { at: T0 });
  await a.service.skipPlan(a.plan.id);
  assert.ok((await a.get()).every((x) => !x.timer));
});

test('timers only work in a started session', async () => {
  const env = await makeEnv();
  const { plan, items } = await env.service.createPlan(D, { minutes: 20 });
  await assert.rejects(env.service.startActivityTimer(plan.id, items[0].id, { at: T0 }), (e) => e instanceof ServiceError && e.code === 'bad-status');
  await env.service.startPlan(plan.id);
  await assert.rejects(env.service.startActivityTimer(plan.id, 'nope', { at: T0 }), (e) => e.code === 'not-found');
});

test('plans written before timers existed load and finish normally', async () => {
  const env = await makeEnv();
  const { plan, items } = await env.service.createPlan(D, { minutes: 20 });
  for (const it of items) { const raw = await env.backend.get('planExercises', it.id); delete raw.timer; delete raw.progress; await env.backend.put('planExercises', raw); }
  await env.service.startPlan(plan.id);
  const loaded = (await env.service.getPlan(plan.id)).items;
  assert.ok(loaded.every((i) => i.timer === null && i.progress === null));
  const { session } = await env.service.finishHomeSession(plan.id, { results: loaded.map((i) => ({ planExerciseId: i.id, status: 'completed', actualDurationSeconds: i.targetDurationSeconds })) });
  assert.equal(session.status, 'completed');
});
