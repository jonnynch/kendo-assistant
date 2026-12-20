import { test } from 'node:test';
import assert from 'node:assert/strict';
import { instructionSections, joinLines, parseLines } from '../src/core/instructions.js';
import { SEED_EXERCISES } from '../src/core/seed.js';
import { MemoryBackend } from '../src/data/backends.js';
import { CURRENT_SCHEMA_VERSION, migrate } from '../src/data/migrations.js';
import { normalizeRecord } from '../src/data/validate.js';
import { makeClock, makeEnv } from './helpers.js';

test('every built-in exercise has complete, concise structured guidance', () => {
  for (const e of SEED_EXERCISES) {
    assert.ok(e.purpose && e.startingPosition, `${e.id} purpose and starting position`);
    assert.ok(e.steps.length >= 3 && e.steps.length <= 6, `${e.id} has 3-6 steps`);
    assert.ok(e.keyPoints.length >= 2 && e.commonMistakes.length >= 2, `${e.id} key points and mistakes`);
    assert.ok(e.instructions && e.description && e.safetyNotes, `${e.id} keeps its original free text and safety notes`);
    assert.equal(e.repsOnly, false);
    for (const t of [...e.steps, ...e.keyPoints, ...e.commonMistakes]) assert.ok(t.length < 260, `${e.id}: "${t.slice(0, 30)}..." is concise`);
  }
});

test('structured exercises expose every section; legacy ones fall back to free text', () => {
  const s = instructionSections({ ...SEED_EXERCISES[0], videoUrl: 'https://example.com/v' });
  assert.equal(s.structured, true);
  assert.ok(s.purpose && s.startingPosition && s.steps.length && s.keyPoints.length && s.commonMistakes.length && s.safetyNotes);
  assert.equal(s.videoUrl, 'https://example.com/v');
  assert.equal(s.notes, '', 'unedited built-in free text is replaced by the steps');
  assert.equal(s.teacherReminder, true);

  const legacy = instructionSections({ id: 'old', name: 'Old', category: 'conditioning', description: 'About it', instructions: 'Do the thing.', safetyNotes: 'Careful.', steps: [] });
  assert.equal(legacy.structured, false);
  assert.equal(legacy.purpose, 'About it', 'description is used when there is no purpose');
  assert.equal(legacy.notes, 'Do the thing.');
  assert.equal(legacy.teacherReminder, false);
  assert.equal(instructionSections({ name: 'Bare' }).isEmpty, true);
});

test('free text a user typed is never hidden when steps are added', () => {
  const custom = instructionSections({ id: 'c1', isCustom: true, instructions: 'My notes', steps: ['One'] });
  assert.equal(custom.notes, 'My notes');
  const editedBuiltIn = instructionSections({ ...SEED_EXERCISES[0], instructions: 'My edited text' });
  assert.equal(editedBuiltIn.notes, 'My edited text');
});

test('line parsing for the editor drops blanks and list markers and round-trips', () => {
  assert.deepEqual(parseLines('1. Stand tall\n\n  - Breathe  \r\n2) Step\n'), ['Stand tall', 'Breathe', 'Step']);
  assert.deepEqual(parseLines(''), []);
  assert.equal(joinLines(['a', 'b']), 'a\nb');
  assert.deepEqual(parseLines(joinLines(['a', 'b'])), ['a', 'b']);
});

test('custom exercises can be created and edited with structured instructions', async () => {
  const { service } = await makeEnv();
  const created = await service.saveExercise({
    name: 'Wall drill', category: 'technique', defaultDurationSeconds: 120,
    purpose: 'Straight cuts', startingPosition: 'Face the wall', steps: ['Raise', '  ', 'Cut'], keyPoints: ['Relax'], commonMistakes: ['Rushing'],
  });
  assert.equal(created.isCustom, true);
  assert.deepEqual(created.steps, ['Raise', 'Cut'], 'blank steps are dropped');
  const edited = await service.saveExercise({ ...created, steps: ['Raise', 'Pause', 'Cut'], repsOnly: false });
  assert.equal(edited.id, created.id);
  assert.deepEqual((await service.listExercises()).find((e) => e.id === created.id).steps, ['Raise', 'Pause', 'Cut']);
  const plain = await service.saveExercise({ name: 'Plain', category: 'footwork', instructions: 'Just text' });
  assert.deepEqual([plain.steps, plain.purpose, plain.repsOnly], [[], '', false], 'older-style input still saves with defaults');
});

test('reps-only exercises need a repetition target', async () => {
  const { service } = await makeEnv();
  await assert.rejects(service.saveExercise({ name: 'Reps', category: 'conditioning', repsOnly: true }), /repetitions/);
  const ok = await service.saveExercise({ name: 'Reps', category: 'conditioning', repsOnly: true, defaultRepetitions: 20 });
  assert.equal(ok.repsOnly, true);
});

test('validation cleans structured arrays and rejects wrong types', () => {
  const ok = normalizeRecord('exercises', { id: 'x', name: 'X', category: 'footwork', steps: [' a ', '', 3, 'b'] });
  assert.deepEqual(ok.value.steps, ['a', 'b']);
  assert.ok(normalizeRecord('exercises', { id: 'x', name: 'X', category: 'footwork', steps: 'not a list' }).error);
  assert.equal(normalizeRecord('planExercises', { id: 'p', planId: 'tp', exerciseId: 'ex' }).value.timer, null);
});

test('migration fills built-in guidance without touching free text, user edits or custom exercises', async () => {
  const backend = new MemoryBackend();
  const seed = SEED_EXERCISES.find((e) => e.id === 'ex-okuri-ashi');
  const old = { ...seed }; for (const k of ['purpose', 'startingPosition', 'steps', 'keyPoints', 'commonMistakes', 'repsOnly']) delete old[k];
  old.instructions = 'Original free text.';
  await backend.put('exercises', { ...old, createdAt: 't', updatedAt: 't' });
  await backend.put('exercises', { ...old, id: 'ex-suri-ashi', name: 'Suri-ashi (gliding steps)', purpose: 'My own purpose', createdAt: 't', updatedAt: 't' });
  await backend.put('exercises', { id: 'mine', name: 'Mine', category: 'footwork', isCustom: true, instructions: 'Mine', createdAt: 't', updatedAt: 't' });
  await backend.put('settings', { id: 'settings', schemaVersion: 1 });
  assert.equal(await migrate(backend, { now: makeClock().now() }), CURRENT_SCHEMA_VERSION);

  const a = await backend.get('exercises', 'ex-okuri-ashi');
  assert.deepEqual(a.steps, seed.steps);
  assert.equal(a.instructions, 'Original free text.', 'free text preserved');
  const b = await backend.get('exercises', 'ex-suri-ashi');
  assert.equal(b.purpose, 'My own purpose', 'user text not overwritten');
  assert.ok(b.steps.length, 'gaps still filled');
  const c = await backend.get('exercises', 'mine');
  assert.deepEqual([c.steps, c.purpose, c.repsOnly, c.instructions], [[], '', false, 'Mine']);
  await migrate(backend, { now: 't' }); // idempotent
});

test('history and session records keep their shape (feedback is the one additive field)', async () => {
  const { service } = await makeEnv();
  const { plan, items } = await service.createPlan('2026-12-19', { minutes: 20 });
  await service.startPlan(plan.id);
  await service.completeActivity(plan.id, items[0].id, { at: 1 });
  const { session, sessionExercises } = await service.finishHomeSession(plan.id, {});
  assert.deepEqual(Object.keys(sessionExercises[0]).sort(), ['actualDurationSeconds', 'actualRepetitions', 'categorySnapshot', 'createdAt', 'exerciseId', 'exerciseNameSnapshot', 'feedback', 'id', 'intensitySnapshot', 'notes', 'order', 'sessionId', 'status', 'updatedAt']);
  assert.equal(session.sessionType, 'home');
  assert.equal((await service.getStats()).count, 1);
});
