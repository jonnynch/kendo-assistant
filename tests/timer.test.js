import { test } from 'node:test';
import assert from 'node:assert/strict';
import { elapsedMs, markAlerted, needsAlert, normalizeTimer, pauseTimer, resetTimer, startTimer, timerView } from '../src/core/timer.js';
import { activityKind, pickActivity, sessionProgress } from '../src/core/activity.js';
import { fmtClock } from '../src/ui/format.js';

const T0 = 1_000_000;
const S = 1000;

test('timer is stopped until started, then start, pause, resume and reset behave', () => {
  assert.equal(timerView(null, 60, T0).phase, 'stopped');
  assert.equal(elapsedMs(null, T0), 0);
  let t = startTimer(null, T0);
  assert.equal(timerView(t, 60, T0 + 10 * S).phase, 'running');
  assert.equal(elapsedMs(t, T0 + 10 * S), 10 * S);
  t = pauseTimer(t, T0 + 10 * S);
  assert.equal(timerView(t, 60, T0 + 500 * S).phase, 'paused');
  assert.equal(elapsedMs(t, T0 + 500 * S), 10 * S, 'paused time does not count');
  t = startTimer(t, T0 + 500 * S); // resume
  assert.equal(elapsedMs(t, T0 + 505 * S), 15 * S);
  assert.equal(resetTimer(), null);
  assert.equal(timerView(resetTimer(), 60, T0).phase, 'stopped');
});

test('starting a running timer or pausing a stopped one changes nothing', () => {
  const t = startTimer(null, T0);
  assert.deepEqual(startTimer(t, T0 + 5 * S), t);
  assert.equal(pauseTimer(null, T0), null);
  const p = pauseTimer(t, T0 + S);
  assert.deepEqual(pauseTimer(p, T0 + 9 * S), p);
});

test('elapsed time comes from timestamps, so a backgrounded or reloaded page is still accurate', () => {
  const t = startTimer(null, T0);
  // No UI ticks at all for 90 seconds (screen locked), then a persisted/reloaded copy is read.
  const reloaded = normalizeTimer(JSON.parse(JSON.stringify(t)));
  assert.equal(elapsedMs(reloaded, T0 + 90 * S), 90 * S);
  const v = timerView(reloaded, 60, T0 + 90 * S);
  assert.equal(v.phase, 'finished');
  assert.equal(v.overtimeMs, 30 * S);
});

test('reaching the target is a visual state only: it keeps counting and is never completion', () => {
  const t = startTimer(null, T0);
  const before = timerView(t, 60, T0 + 59 * S);
  assert.equal(before.phase, 'running');
  assert.equal(before.remainingMs, S);
  const at = timerView(t, 60, T0 + 60 * S);
  assert.equal(at.phase, 'finished');
  assert.equal(at.reached, true);
  assert.equal(at.running, true, 'still running so the user can carry on');
  assert.equal(at.remainingMs, 0);
  const over = timerView(t, 60, T0 + 100 * S);
  assert.equal(over.overtimeMs, 40 * S);
  assert.equal(over.elapsedMs, 100 * S);
  assert.equal(timerView(pauseTimer(t, T0 + 70 * S), 60, T0 + 999 * S).running, false);
});

test('the target alert fires once per run and again after a reset', () => {
  let t = startTimer(null, T0);
  assert.equal(needsAlert(t, 60, T0 + 30 * S), false);
  assert.equal(needsAlert(t, 60, T0 + 61 * S), true);
  t = markAlerted(t, T0 + 61 * S);
  assert.equal(needsAlert(t, 60, T0 + 70 * S), false);
  assert.equal(needsAlert(pauseTimer(t, T0 + 70 * S), 60, T0 + 80 * S), false, 'pause and resume do not re-alert');
  assert.equal(needsAlert(startTimer(null, T0 + 200 * S), 60, T0 + 270 * S), true, 'a fresh run alerts again');
});

test('a clock that moves backwards never gives negative time, and bad stored data is ignored', () => {
  const t = startTimer(null, T0);
  assert.equal(elapsedMs(t, T0 - 5 * S), 0);
  assert.equal(normalizeTimer({ status: 'running' }), null);
  assert.equal(normalizeTimer({ status: 'weird' }), null);
  assert.equal(normalizeTimer('x'), null);
  assert.equal(normalizeTimer({ status: 'paused', accumulatedMs: -5 }).accumulatedMs, 0);
  assert.ok(elapsedMs(startTimer(null, 0), 10 ** 12) <= 24 * 3600 * 1000, 'capped at 24 h');
});

test('clock formatting: remaining rounds up and elapsed rounds down so they agree at the target', () => {
  assert.equal(fmtClock(0), '0:00');
  assert.equal(fmtClock(65_000), '1:05');
  assert.equal(fmtClock(3_723_000), '1:02:03');
  assert.equal(fmtClock(59_100, 'ceil'), '1:00');
  assert.equal(fmtClock(59_900), '0:59');
});

test('activity helpers: rep-only vs timed, progress counts, which activity is shown', () => {
  const ex = (repsOnly) => ({ repsOnly });
  assert.equal(activityKind({ exercise: ex(true), targetRepetitions: 10 }), 'reps');
  assert.equal(activityKind({ exercise: ex(true), targetRepetitions: null }), 'timed', 'no rep target: fall back to a timer');
  assert.equal(activityKind({ exercise: ex(false), targetRepetitions: 10 }), 'timed', 'duration and reps support both');
  assert.equal(activityKind({ exercise: null, targetRepetitions: 10 }), 'timed');
  const items = [
    { id: 'a', progress: { status: 'completed' } }, { id: 'b', progress: { status: 'skipped' } },
    { id: 'c', progress: null }, { id: 'd', progress: null, timer: { status: 'paused' } },
  ];
  assert.deepEqual(sessionProgress(items), { total: 4, completed: 1, partial: 0, skipped: 1, finished: 2, remaining: 2 });
  assert.equal(pickActivity(items).id, 'd', 'the activity with a timer comes first');
  assert.equal(pickActivity(items, 'a').id, 'a', 'explicit choice wins');
  assert.equal(pickActivity(items.slice(0, 2)), null);
});
