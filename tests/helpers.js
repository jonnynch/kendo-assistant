import { SEED_EXERCISES } from '../src/core/seed.js';
import { addDays } from '../src/core/dates.js';
import { MemoryBackend } from '../src/data/backends.js';
import { Repository } from '../src/data/repository.js';
import { createService } from '../src/data/service.js';

export const DATE = '2026-12-19';
export const ALL = ['bodyweight', 'shinai', 'fitness'];

export const EXERCISES = SEED_EXERCISES.map((e) => ({ ...e }));
export const exById = (id) => EXERCISES.find((e) => e.id === id);

export function baseInput(over = {}) {
  return {
    date: DATE,
    availableMinutes: 30,
    exercises: EXERCISES,
    sessions: [],
    plannedSessions: [],
    defaultEquipment: ALL,
    overrides: [],
    variant: 0,
    ...over,
  };
}

let n = 0;
/** Actual session fixture: `daysAgo` relative to `date`. */
export function session({ date = DATE, daysAgo = 0, minutes = 30, intensity = 2, type = 'home', status = 'completed', exercises = [], id } = {}) {
  n++;
  return {
    id: id || `s${n}`, date: daysAgo ? addDays(date, -daysAgo) : date, sessionType: type,
    actualDurationSeconds: minutes * 60, intensity, status, exercises,
  };
}

export function planned({ date = DATE, daysAhead = 0, minutes = 60, intensity = 2, status = 'planned', type = 'keiko', startTime = null, id } = {}) {
  n++;
  return {
    id: id || `p${n}`, date: daysAhead ? addDays(date, daysAhead) : date, startTime,
    expectedDurationMinutes: minutes, sessionType: type, expectedIntensity: intensity, status,
  };
}

/** A few ordinary sessions so the beginner default does not apply. */
export function steadyHistory(date = DATE) {
  return [4, 5, 6].map((d) => session({ date, daysAgo: d, minutes: 20, intensity: 1 }));
}

export const itemExercises = (rec) => rec.items.map((i) => exById(i.exerciseId));
export const seconds = (rec, pred = () => true) => rec.items.filter(pred).reduce((a, i) => a + i.targetDurationSeconds, 0);

/** Duration-weighted mean intensity of a recommendation. */
export function meanIntensity(rec) {
  const total = seconds(rec);
  return rec.items.reduce((a, i) => a + exById(i.exerciseId).intensity * i.targetDurationSeconds, 0) / total;
}

export function makeClock(start = '2026-12-19T08:00:00.000Z') {
  let t = Date.parse(start);
  return { now: () => new Date((t += 1000)).toISOString() };
}

export function makeIds() {
  const counters = {};
  return (prefix) => `${prefix}_${String((counters[prefix] = (counters[prefix] || 0) + 1)).padStart(4, '0')}`;
}

export async function makeEnv({ backend = new MemoryBackend(), migrations } = {}) {
  const clock = makeClock();
  const repo = new Repository(backend, { now: clock.now, newId: makeIds(), ...(migrations ? { migrations } : {}) });
  await repo.init();
  return { backend, repo, service: createService(repo), clock };
}

/** Completes every item of a plan and returns the finish result. */
export async function finishAll(service, planId, status = 'completed') {
  const { items } = await service.getPlan(planId);
  const results = items.map((i) => ({
    planExerciseId: i.id, status, actualDurationSeconds: i.targetDurationSeconds, actualRepetitions: i.targetRepetitions,
  }));
  return service.finishHomeSession(planId, { results });
}
