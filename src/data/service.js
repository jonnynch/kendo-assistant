// Domain operations. UI code calls these; they use the repository and the pure core modules.

import { DEFAULT_MINUTES, recommend } from '../core/engine.js';
import { addDays, isISODate, localISODate } from '../core/dates.js';
import { findOverlap, getEffectiveEquipment, normalizeEquipment } from '../core/equipment.js';
import { buildSessionExercises, deriveSessionIntensity, deriveSessionStatus, summarizeActual } from '../core/records.js';
import { activityKind, resultFromProgress } from '../core/activity.js';
import { FEEDBACK, applyFeedback, canProgress } from '../core/progression.js';
import { elapsedMs, markAlerted, normalizeTimer, pauseTimer, resetTimer, startTimer } from '../core/timer.js';
import { ValidationError } from './validate.js';

export class ServiceError extends Error {
  constructor(message, code = 'error') { super(message); this.name = 'ServiceError'; this.code = code; }
}
export class OverlapError extends ServiceError {
  constructor(conflict) {
    super(`This overlaps an existing equipment override (${conflict.startDate} to ${conflict.endDate || 'open-ended'}). Edit or remove that one first.`, 'overlap');
    this.name = 'OverlapError';
    this.conflict = conflict;
  }
}

const EDITABLE = ['recommended', 'customised'];
const byDateThenTime = (a, b) => a.date.localeCompare(b.date) || String(a.startTime || '').localeCompare(String(b.startTime || '')) || a.id.localeCompare(b.id);

// Compares a stored plan with a freshly built recommendation, field for field.
const itemSignature = (i) => [i.exerciseId, i.phase, i.targetDurationSeconds, i.targetRepetitions ?? null, i.notes || ''].join('|');
const matchesRecommendation = (plan, items, rec) =>
  plan.availableMinutes === rec.availableMinutes && plan.objective === rec.objective
  && plan.estimatedDurationSeconds === rec.estimatedDurationSeconds && plan.recommendationReason === rec.reason
  && plan.mode === rec.meta.mode && JSON.stringify(plan.equipment) === JSON.stringify(rec.equipment)
  && items.length === rec.items.length && items.every((it, n) => itemSignature(it) === itemSignature(rec.items[n]));

export function createService(repo) {
  // ---------- settings ----------
  const getSettings = () => repo.getSettings();

  async function updateSettings(patch) {
    const next = {};
    if (patch.defaultEquipment) next.defaultEquipment = normalizeEquipment(patch.defaultEquipment);
    if ('defaultAvailableMinutes' in patch) next.defaultAvailableMinutes = patch.defaultAvailableMinutes || null;
    return repo.save('settings', { id: 'settings', ...next });
  }

  // ---------- exercises ----------
  async function listExercises({ activeOnly = false } = {}) {
    const all = await repo.list('exercises');
    return all.filter((e) => !activeOnly || e.isActive).sort((a, b) => a.name.localeCompare(b.name));
  }

  async function saveExercise(data) {
    if (data.repsOnly && !(Number(data.defaultRepetitions) > 0)) throw new ValidationError('A repetitions-only exercise needs a suggested number of repetitions');
    const isNew = !data.id;
    return repo.save('exercises', { ...data, ...(isNew ? { isCustom: true, isActive: data.isActive !== false } : {}) });
  }

  const setExerciseActive = (id, isActive) => repo.save('exercises', { id, isActive: !!isActive });

  /** Back to the starting target. Used when a level no longer suits the person. */
  async function resetProgression(id) {
    if (!(await repo.get('exercises', id))) throw new ServiceError('Exercise not found', 'not-found');
    return repo.save('exercises', { id, progressionLevel: 0, easyStreak: 0, lastIncreaseDate: null });
  }

  // ---------- equipment ----------
  async function listOverrides() {
    return (await repo.list('equipmentOverrides')).sort((a, b) => a.startDate.localeCompare(b.startDate));
  }

  async function addOverride({ startDate, endDate = null, availableEquipment, notes = '' }) {
    const candidate = { startDate, endDate: endDate || null, availableEquipment: normalizeEquipment(availableEquipment), notes };
    assertOverrideDates(candidate);
    const conflict = findOverlap(candidate, await listOverrides());
    if (conflict) throw new OverlapError(conflict);
    return repo.save('equipmentOverrides', candidate);
  }

  async function updateOverride(id, patch) {
    const existing = await repo.get('equipmentOverrides', id);
    if (!existing) throw new ServiceError('Override not found', 'not-found');
    const candidate = { ...existing, ...patch };
    if (patch.availableEquipment) candidate.availableEquipment = normalizeEquipment(patch.availableEquipment);
    candidate.endDate = candidate.endDate || null;
    assertOverrideDates(candidate);
    const conflict = findOverlap(candidate, await listOverrides(), id);
    if (conflict) throw new OverlapError(conflict);
    return repo.save('equipmentOverrides', candidate);
  }

  function assertOverrideDates(o) {
    if (!isISODate(o.startDate)) throw new ValidationError('Start date is required');
    if (o.endDate && !isISODate(o.endDate)) throw new ValidationError('End date is invalid');
    if (o.endDate && o.endDate < o.startDate) throw new ValidationError('End date must not be before the start date');
  }

  /** Clearing an override simply removes it; defaults were never touched. */
  const removeOverride = (id) => repo.remove('equipmentOverrides', id);

  /** "I'm back": the override stays in force through the day before `date`. */
  async function endOverride(id, date) {
    const o = await repo.get('equipmentOverrides', id);
    if (!o) return null;
    const lastDay = addDays(date, -1);
    if (lastDay < o.startDate) { await removeOverride(id); return null; }
    return repo.save('equipmentOverrides', { id, endDate: lastDay });
  }

  async function effectiveEquipment(date) {
    const [settings, overrides] = await Promise.all([getSettings(), listOverrides()]);
    return getEffectiveEquipment(date, settings.defaultEquipment, overrides);
  }

  async function nextOverride(date) {
    return (await listOverrides()).find((o) => o.startDate > date) || null;
  }

  // ---------- planned dojo sessions ----------
  const dojoFields = (d) => ({
    date: d.date,
    startTime: d.startTime || null,
    expectedDurationMinutes: Number(d.expectedDurationMinutes) || 60,
    sessionType: d.sessionType || 'keiko',
    expectedIntensity: Number(d.expectedIntensity) || 2,
    notes: d.notes || '',
  });

  const planDojo = (d) => repo.save('plannedDojoSessions', { ...dojoFields(d), status: 'planned' });

  async function updatePlannedDojo(id, patch) {
    const p = await mustGetPlanned(id);
    if (p.status !== 'planned') throw new ServiceError('Only planned sessions can be edited', 'bad-status');
    return repo.save('plannedDojoSessions', { ...dojoFields({ ...p, ...patch }), id });
  }

  async function mustGetPlanned(id) {
    const p = await repo.get('plannedDojoSessions', id);
    if (!p) throw new ServiceError('Planned session not found', 'not-found');
    return p;
  }

  /** The original is kept as 'rescheduled' and a new planned record is created. */
  async function rescheduleDojo(id, { date, startTime = null }) {
    const p = await mustGetPlanned(id);
    if (p.status !== 'planned') throw new ServiceError('Only planned sessions can be rescheduled', 'bad-status');
    const next = await repo.save('plannedDojoSessions', {
      ...dojoFields({ ...p, date, startTime }), status: 'planned', rescheduledFromId: id,
    });
    await repo.save('plannedDojoSessions', { id, status: 'rescheduled', rescheduledToId: next.id });
    return next;
  }

  async function cancelDojo(id) {
    const p = await mustGetPlanned(id);
    if (p.status !== 'planned') throw new ServiceError('Only planned sessions can be cancelled', 'bad-status');
    return repo.save('plannedDojoSessions', { id, status: 'cancelled' });
  }

  /**
   * Creates (or returns the existing) actual dojo session linked to the planned one.
   * Idempotent: completing twice never creates a second record.
   */
  async function completePlannedDojo(id, { actualDurationSeconds, intensity, notes, date } = {}) {
    const p = await mustGetPlanned(id);
    const sessions = await repo.list('trainingSessions');
    let session = sessions.find((s) => s.plannedDojoSessionId === id);
    if (!session) {
      if (p.status !== 'planned') throw new ServiceError('Only planned sessions can be completed', 'bad-status');
      session = await repo.save('trainingSessions', {
        date: date || p.date,
        sessionType: 'dojo',
        planId: null,
        plannedDojoSessionId: id,
        actualDurationSeconds: Math.round(actualDurationSeconds > 0 ? actualDurationSeconds : p.expectedDurationMinutes * 60),
        status: 'completed',
        intensity: intensity || p.expectedIntensity,
        notes: notes ?? p.notes ?? '',
        startedAt: null,
        completedAt: repo.now(),
      });
    }
    if (p.status !== 'completed' || p.completedSessionId !== session.id) {
      await repo.save('plannedDojoSessions', { id, status: 'completed', completedSessionId: session.id });
    }
    return session;
  }

  /** Manual dojo keiko record; no planned session needed. */
  async function recordDojoKeiko({ date, durationMinutes, intensity = 2, notes = '' }) {
    if (!isISODate(date)) throw new ValidationError('Date is required');
    if (!(Number(durationMinutes) > 0)) throw new ValidationError('Duration must be greater than zero');
    return repo.save('trainingSessions', {
      date, sessionType: 'dojo', planId: null, plannedDojoSessionId: null,
      actualDurationSeconds: Math.round(Number(durationMinutes) * 60),
      status: 'completed', intensity: Number(intensity) || 2, notes,
      startedAt: null, completedAt: repo.now(),
    });
  }

  async function listPlannedDojo() {
    return (await repo.list('plannedDojoSessions')).filter((p) => p.status === 'planned').sort(byDateThenTime);
  }

  async function upcomingDojo(date) {
    const planned = await listPlannedDojo();
    return { overdue: planned.filter((p) => p.date < date), upcoming: planned.filter((p) => p.date >= date) };
  }

  // ---------- plans ----------
  async function recommendationInputs() {
    const [exercises, settings, overrides, plannedSessions, sessions, sessionExercises, plans, planItems] = await Promise.all([
      repo.list('exercises'), getSettings(), repo.list('equipmentOverrides'), repo.list('plannedDojoSessions'),
      repo.list('trainingSessions'), repo.list('sessionExercises'),
      repo.list('trainingPlans'), repo.list('planExercises'),
    ]);
    const bySession = new Map();
    for (const se of sessionExercises) {
      if (!bySession.has(se.sessionId)) bySession.set(se.sessionId, []);
      bySession.get(se.sessionId).push(se);
    }
    return {
      exercises, defaultEquipment: settings.defaultEquipment, overrides, plannedSessions,
      plans: plans.map((p) => ({ ...p, items: planItems.filter((i) => i.planId === p.id) })),
      sessions: sessions.map((s) => ({ ...s, exercises: bySession.get(s.id) || [] })),
    };
  }

  async function buildRecommendation(date, minutes, variant = 0) {
    return recommend({ ...(await recommendationInputs()), date, availableMinutes: minutes, variant });
  }

  async function writeItems(planId, items) {
    for (const [order, it] of items.entries()) {
      await repo.save('planExercises', {
        planId, exerciseId: it.exerciseId, order, phase: it.phase || 'main',
        targetDurationSeconds: it.targetDurationSeconds, targetRepetitions: it.targetRepetitions ?? null, notes: it.notes || '',
        intensity: Number.isInteger(it.intensity) && it.intensity >= 1 && it.intensity <= 3 ? it.intensity : null,
      });
    }
  }

  async function clearItems(planId) {
    for (const it of (await repo.list('planExercises')).filter((i) => i.planId === planId)) await repo.remove('planExercises', it.id);
  }

  async function createPlan(date, { minutes, variant = 0 } = {}) {
    if (!isISODate(date)) throw new ValidationError('Date is required');
    const settings = await getSettings();
    const rec = await buildRecommendation(date, minutes ?? settings.defaultAvailableMinutes ?? DEFAULT_MINUTES, variant);
    const plan = await repo.save('trainingPlans', {
      date, availableMinutes: rec.availableMinutes, objective: rec.objective,
      estimatedDurationSeconds: rec.estimatedDurationSeconds, status: 'recommended',
      recommendationReason: rec.reason, variant, mode: rec.meta.mode, equipment: rec.equipment,
    });
    await writeItems(plan.id, rec.items);
    return getPlan(plan.id);
  }

  async function getPlan(id) {
    const plan = await repo.get('trainingPlans', id);
    if (!plan) return null;
    const [rows, exercises, sessions] = await Promise.all([repo.list('planExercises'), repo.list('exercises'), repo.list('trainingSessions')]);
    const byId = new Map(exercises.map((e) => [e.id, e]));
    const items = rows.filter((r) => r.planId === id).sort((a, b) => a.order - b.order)
      .map((r) => ({ ...r, timer: normalizeTimer(r.timer), exercise: byId.get(r.exerciseId) || null }));
    const session = sessions.find((s) => s.planId === id) || null;
    return { plan, items, session: session ? await attachExercises(session) : null };
  }

  /** The plan to show for a date: the latest in-progress one, otherwise the latest of any status. */
  async function planForDate(date) {
    const plans = (await repo.list('trainingPlans')).filter((p) => p.date === date)
      .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)) || b.id.localeCompare(a.id));
    const chosen = plans.find((p) => ['recommended', 'customised', 'started'].includes(p.status)) || plans[0];
    return chosen ? getPlan(chosen.id) : null;
  }

  async function mustGetPlan(id, allowed) {
    const plan = await repo.get('trainingPlans', id);
    if (!plan) throw new ServiceError('Plan not found', 'not-found');
    if (allowed && !allowed.includes(plan.status)) throw new ServiceError(`This session is already ${plan.status}.`, 'bad-status');
    return plan;
  }

  async function regeneratePlan(planId, { minutes, bumpVariant = true } = {}) {
    const plan = await mustGetPlan(planId, EDITABLE);
    const variant = (plan.variant || 0) + (bumpVariant ? 1 : 0);
    const rec = await buildRecommendation(plan.date, minutes ?? plan.availableMinutes, variant);
    await applyRecommendation(planId, rec, variant);
    return getPlan(planId);
  }

  /** Replaces a plan's exercises and summary with a recommendation, in place. */
  async function applyRecommendation(planId, rec, variant) {
    await clearItems(planId);
    await writeItems(planId, rec.items);
    await repo.save('trainingPlans', {
      id: planId, availableMinutes: rec.availableMinutes, objective: rec.objective,
      estimatedDurationSeconds: rec.estimatedDurationSeconds, status: 'recommended',
      recommendationReason: rec.reason, variant, mode: rec.meta.mode, equipment: rec.equipment,
    });
  }

  /**
   * Today's plan, brought up to date with the current planned dojo sessions and equipment.
   * Only an untouched 'recommended' plan is ever rewritten, and only when the engine's output for
   * today actually differs from what is stored. Customised, started, finished and skipped plans
   * are returned as they are. Keeps the plan's variant and minutes, so a manual Regenerate sticks.
   * `skipPlanId` leaves a plan alone while the person is editing it. Returns null when there is no plan.
   */
  async function refreshRecommendation(date, { skipPlanId = null } = {}) {
    const current = await planForDate(date);
    if (!current || current.plan.status !== 'recommended' || current.plan.id === skipPlanId) return current;
    const { plan, items } = current;
    const variant = plan.variant || 0;
    const rec = await buildRecommendation(date, plan.availableMinutes, variant);
    if (matchesRecommendation(plan, items, rec)) return current;
    // Re-check just before writing: the plan may have been customised or started in the meantime.
    const latest = await repo.get('trainingPlans', plan.id);
    if (!latest || latest.status !== 'recommended') return planForDate(date);
    await applyRecommendation(plan.id, rec, variant);
    return getPlan(plan.id);
  }

  /** Replace the whole exercise list (add, remove, replace, reorder, adjust). */
  async function savePlanItems(planId, items) {
    await mustGetPlan(planId, EDITABLE);
    await clearItems(planId);
    await writeItems(planId, items);
    await repo.save('trainingPlans', {
      id: planId, status: 'customised',
      estimatedDurationSeconds: items.reduce((a, i) => a + (Number(i.targetDurationSeconds) || 0), 0),
    });
    return getPlan(planId);
  }

  async function startPlan(planId) {
    const plan = await mustGetPlan(planId);
    if (plan.status === 'started') return getPlan(planId);
    await mustGetPlan(planId, EDITABLE);
    await repo.save('trainingPlans', { id: planId, status: 'started', startedAt: repo.now() });
    return getPlan(planId);
  }

  async function unstartPlan(planId) {
    await mustGetPlan(planId, ['started']);
    await clearActivityState(planId, { progress: true });
    await repo.save('trainingPlans', { id: planId, status: 'recommended', startedAt: null });
    return getPlan(planId);
  }

  async function skipPlan(planId, reason = 'skipped') {
    await mustGetPlan(planId, [...EDITABLE, 'started']);
    await clearActivityState(planId);
    return repo.save('trainingPlans', { id: planId, status: 'skipped', skipReason: reason });
  }

  /** A rest day is a skipped plan with reason 'rest'. It is never counted as training. */
  async function markRestDay(date) {
    const current = await planForDate(date);
    if (current && [...EDITABLE, 'started'].includes(current.plan.status)) return skipPlan(current.plan.id, 'rest');
    return repo.save('trainingPlans', {
      date, availableMinutes: 0, objective: 'Rest day', estimatedDurationSeconds: 0, status: 'skipped',
      recommendationReason: 'You chose a rest day.', skipReason: 'rest',
    });
  }

  /**
   * Completes a home session. If nothing was done, the plan is marked skipped and no session is created.
   * Returns { session, sessionExercises } or { session: null }.
   */
  async function finishHomeSession(planId, { results = [], actualDurationSeconds, notes = '' } = {}) {
    const existing = (await repo.list('trainingSessions')).find((s) => s.planId === planId);
    if (existing) return { session: existing, sessionExercises: await sessionExercisesFor(existing.id) };

    const plan = await mustGetPlan(planId, [...EDITABLE, 'started']);
    const { items } = await getPlan(planId);
    const exercises = await repo.list('exercises');
    // An explicit result wins; otherwise use what was recorded as the user finished each activity.
    // An activity that was never completed or skipped counts as skipped, even if its timer ran.
    const explicit = new Map((results || []).map((r) => [r.planExerciseId, r]));
    const merged = items.map((i) => explicit.get(i.id) || resultFromProgress(i)).filter(Boolean);
    const drafts = buildSessionExercises(items, merged, new Map(exercises.map((e) => [e.id, e])), { mode: plan.mode });
    const status = deriveSessionStatus(drafts);

    await clearActivityState(planId);
    if (status === 'none') {
      await repo.save('trainingPlans', { id: planId, status: 'skipped', skipReason: 'nothing-completed' });
      return { session: null, sessionExercises: [], progression: [] };
    }

    const sum = drafts.reduce((a, d) => a + d.actualDurationSeconds, 0);
    const session = await repo.save('trainingSessions', {
      date: plan.date, sessionType: 'home', planId, plannedDojoSessionId: null,
      actualDurationSeconds: Math.round(actualDurationSeconds > 0 ? actualDurationSeconds : sum),
      status, intensity: deriveSessionIntensity(drafts), notes,
      startedAt: plan.startedAt || null, completedAt: repo.now(),
    });
    const sessionExercises = [];
    for (const d of drafts) sessionExercises.push(await repo.save('sessionExercises', { ...d, sessionId: session.id }));
    await repo.save('trainingPlans', { id: planId, status });

    // Ratings given during the session move each exercise's level. This is the only place that happens,
    // and it runs once: a finished session is returned as it is above, so it is never applied twice.
    const { updates, results: progression } = applyFeedback(exercises, sessionExercises, plan.date);
    for (const u of updates) await repo.save('exercises', { id: u.id, ...u.patch });
    return { session, sessionExercises, progression };
  }


  // ---------- activities in a running session ----------
  // Timer and progress live on the plan item (planExercises.timer / .progress), so they survive a
  // reload. Times are epoch milliseconds supplied by the caller (`at`), never read from the repo
  // clock, so elapsed time stays correct however long the page was in the background.

  async function mustGetActivity(planId, itemId) {
    await mustGetPlan(planId, ['started']);
    const row = await repo.get('planExercises', itemId);
    if (!row || row.planId !== planId) throw new ServiceError('Activity not found', 'not-found');
    return { row, exercise: await repo.get('exercises', row.exerciseId) };
  }

  async function mustGetTimedActivity(planId, itemId) {
    const found = await mustGetActivity(planId, itemId);
    if (found.row.progress) throw new ServiceError('This activity is already finished. Reopen it to use the timer again.', 'bad-status');
    if (activityKind({ ...found.row, exercise: found.exercise }) === 'reps') throw new ServiceError('Repetition-only activities do not use a timer.', 'no-timer');
    return found;
  }

  /** Only one timer may run at a time, across every plan. */
  async function pauseOtherTimers(exceptId, at) {
    for (const r of await repo.list('planExercises')) {
      const t = r.id !== exceptId ? normalizeTimer(r.timer) : null;
      if (t && t.status === 'running') await repo.save('planExercises', { id: r.id, timer: pauseTimer(t, at) });
    }
  }

  async function startActivityTimer(planId, itemId, { at = Date.now() } = {}) {
    const { row } = await mustGetTimedActivity(planId, itemId);
    await pauseOtherTimers(itemId, at);
    const timer = startTimer(row.timer, at);
    await repo.save('planExercises', { id: itemId, timer });
    return timer;
  }

  async function pauseActivityTimer(planId, itemId, { at = Date.now() } = {}) {
    const { row } = await mustGetTimedActivity(planId, itemId);
    const timer = pauseTimer(row.timer, at);
    await repo.save('planExercises', { id: itemId, timer });
    return timer;
  }

  async function resumeActivityTimer(planId, itemId, { at = Date.now() } = {}) {
    const { row } = await mustGetTimedActivity(planId, itemId);
    if (!normalizeTimer(row.timer)) throw new ServiceError('Start the timer first.', 'bad-status');
    return startActivityTimer(planId, itemId, { at });
  }

  async function resetActivityTimer(planId, itemId) {
    await mustGetTimedActivity(planId, itemId);
    await repo.save('planExercises', { id: itemId, timer: resetTimer() });
    return null;
  }

  /** Remembers that the target alert has been shown, so a reload does not fire it again. */
  async function acknowledgeTimerAlert(planId, itemId, { at = Date.now() } = {}) {
    const { row } = await mustGetTimedActivity(planId, itemId);
    const timer = markAlerted(row.timer, at);
    if (timer) await repo.save('planExercises', { id: itemId, timer });
    return timer;
  }

  /**
   * The only way an activity becomes completed or partial: an explicit user action.
   * Actual minutes default to the timer's elapsed time (else the target, for 'completed'); the
   * user may override both minutes and repetitions.
   */
  async function completeActivity(planId, itemId, { status = 'completed', actualDurationSeconds, actualRepetitions, at = Date.now() } = {}) {
    if (status !== 'completed' && status !== 'partial') throw new ValidationError('Status must be completed or partial');
    const { row } = await mustGetActivity(planId, itemId);
    const elapsed = elapsedMs(row.timer, at);
    let seconds;
    if (actualDurationSeconds != null) seconds = actualDurationSeconds;
    else if (elapsed > 0) seconds = elapsed / 1000;
    else seconds = status === 'completed' ? row.targetDurationSeconds : 0;
    const reps = actualRepetitions != null ? actualRepetitions : (status === 'completed' ? row.targetRepetitions ?? null : null);
    return saveProgress(itemId, status, seconds, reps);
  }

  const skipActivity = async (planId, itemId) => {
    await mustGetActivity(planId, itemId);
    return saveProgress(itemId, 'skipped', 0, null);
  };

  /** Too easy / Suitable / Too hard for a finished activity; null clears it. Applied when the session is finished. */
  async function setActivityFeedback(planId, itemId, feedback) {
    if (feedback != null && !FEEDBACK.includes(feedback)) throw new ValidationError('Feedback must be too_easy, suitable or too_hard');
    const { row, exercise } = await mustGetActivity(planId, itemId);
    if (!row.progress || row.progress.status === 'skipped') throw new ServiceError('Finish the activity before rating it.', 'bad-status');
    if (feedback && !canProgress(exercise)) throw new ServiceError('This exercise does not progress, so it is not rated.', 'no-progression');
    const progress = { ...row.progress, feedback: feedback ?? null };
    await repo.save('planExercises', { id: itemId, progress });
    return progress;
  }

  /** Undo a completed, partial or skipped activity so it can be done again. */
  async function reopenActivity(planId, itemId) {
    await mustGetActivity(planId, itemId);
    await repo.save('planExercises', { id: itemId, progress: null, timer: null });
  }

  async function saveProgress(itemId, status, seconds, reps) {
    const actualDurationSeconds = status === 'skipped' ? 0 : Math.max(0, Math.round(Number(seconds) || 0));
    const actualRepetitions = status === 'skipped' || reps == null ? null : Math.max(0, Math.round(Number(reps) || 0));
    const progress = { status, actualDurationSeconds, actualRepetitions, at: repo.now() };
    await repo.save('planExercises', { id: itemId, progress, timer: null });
    return progress;
  }

  async function clearActivityState(planId, { progress = false } = {}) {
    for (const r of (await repo.list('planExercises')).filter((i) => i.planId === planId)) {
      if (r.timer || (progress && r.progress)) await repo.save('planExercises', { id: r.id, timer: null, ...(progress ? { progress: null } : {}) });
    }
  }

  // ---------- history ----------
  async function sessionExercisesFor(sessionId) {
    return (await repo.list('sessionExercises')).filter((e) => e.sessionId === sessionId).sort((a, b) => a.order - b.order);
  }

  async function attachExercises(session) {
    return { ...session, exercises: await sessionExercisesFor(session.id) };
  }

  async function listHistory({ limit = 100 } = {}) {
    const [sessions, exercises] = await Promise.all([repo.list('trainingSessions'), repo.list('sessionExercises')]);
    const by = new Map();
    for (const e of exercises) { if (!by.has(e.sessionId)) by.set(e.sessionId, []); by.get(e.sessionId).push(e); }
    return sessions
      .sort((a, b) => b.date.localeCompare(a.date) || String(b.completedAt).localeCompare(String(a.completedAt)))
      .slice(0, limit)
      .map((s) => ({ ...s, exercises: (by.get(s.id) || []).sort((a, b) => a.order - b.order) }));
  }

  async function getStats(range) {
    return summarizeActual(await repo.list('trainingSessions'), range);
  }

  return {
    today: () => localISODate(),
    getSettings, updateSettings,
    listExercises, saveExercise, setExerciseActive, resetProgression,
    listOverrides, addOverride, updateOverride, removeOverride, endOverride, effectiveEquipment, nextOverride,
    planDojo, updatePlannedDojo, rescheduleDojo, cancelDojo, completePlannedDojo, listPlannedDojo, upcomingDojo,
    recordDojoKeiko,
    buildRecommendation, createPlan, getPlan, planForDate, refreshRecommendation, regeneratePlan, savePlanItems,
    startPlan, unstartPlan, skipPlan, markRestDay, finishHomeSession,
    startActivityTimer, pauseActivityTimer, resumeActivityTimer, resetActivityTimer, acknowledgeTimerAlert,
    completeActivity, skipActivity, reopenActivity, setActivityFeedback,
    listHistory, getStats,
    get warnings() { return repo.warnings; },
  };
}
