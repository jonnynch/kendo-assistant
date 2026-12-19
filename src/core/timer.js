// Pure activity-timer logic: no clock, storage or DOM. Callers pass the current time in epoch ms.
//
// A timer is a plain object that is safe to persist:
//   { status: 'running' | 'paused', accumulatedMs, startedAtMs, alertedAtMs }
// `null` means stopped (never started, or reset). Elapsed time is always derived from timestamps
// (accumulated + now - startedAt), so it stays correct when the page is backgrounded, the screen
// locks or the app is reloaded. Nothing here ever completes an activity: reaching the target only
// changes the derived view.

export const MAX_ELAPSED_MS = 24 * 60 * 60 * 1000; // matches the 24 h cap on a recorded session

const finite = (v) => typeof v === 'number' && Number.isFinite(v);

/** Returns a clean timer, or null if `raw` is missing or unusable. */
export function normalizeTimer(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.status !== 'running' && raw.status !== 'paused') return null;
  const accumulatedMs = finite(raw.accumulatedMs) && raw.accumulatedMs > 0 ? raw.accumulatedMs : 0;
  if (raw.status === 'running' && !finite(raw.startedAtMs)) return null;
  return {
    status: raw.status,
    accumulatedMs,
    startedAtMs: raw.status === 'running' ? raw.startedAtMs : null,
    alertedAtMs: finite(raw.alertedAtMs) ? raw.alertedAtMs : null,
  };
}

/** Elapsed milliseconds. A clock that moved backwards never produces negative or shrinking time. */
export function elapsedMs(timer, nowMs) {
  const t = normalizeTimer(timer);
  if (!t) return 0;
  const running = t.status === 'running' ? Math.max(0, nowMs - t.startedAtMs) : 0;
  return Math.min(MAX_ELAPSED_MS, t.accumulatedMs + running);
}

/** Start from stopped, or resume from paused. Starting a running timer changes nothing. */
export function startTimer(timer, nowMs) {
  const t = normalizeTimer(timer);
  if (t && t.status === 'running') return t;
  return { status: 'running', accumulatedMs: t ? t.accumulatedMs : 0, startedAtMs: nowMs, alertedAtMs: t ? t.alertedAtMs : null };
}

/** Pause a running timer, keeping the time so far. Anything else is returned unchanged. */
export function pauseTimer(timer, nowMs) {
  const t = normalizeTimer(timer);
  if (!t || t.status !== 'running') return t;
  return { status: 'paused', accumulatedMs: elapsedMs(t, nowMs), startedAtMs: null, alertedAtMs: t.alertedAtMs };
}

/** Reset returns to the stopped state, which also lets the target alert fire again next time. */
export const resetTimer = () => null;

export function markAlerted(timer, nowMs) {
  const t = normalizeTimer(timer);
  return t ? { ...t, alertedAtMs: nowMs } : t;
}

/**
 * Everything the UI needs. `phase` is one of stopped | running | paused | finished.
 * 'finished' means the target time has been reached; it never means the activity is complete.
 * `running` says whether time is still counting (overtime keeps counting after the target).
 */
export function timerView(timer, targetSeconds, nowMs) {
  const t = normalizeTimer(timer);
  const targetMs = Math.max(0, Math.round((Number(targetSeconds) || 0) * 1000));
  const elapsed = elapsedMs(t, nowMs);
  const reached = !!t && targetMs > 0 && elapsed >= targetMs;
  const phase = !t ? 'stopped' : reached ? 'finished' : t.status;
  return {
    phase,
    running: !!t && t.status === 'running',
    elapsedMs: elapsed,
    targetMs,
    remainingMs: Math.max(0, targetMs - elapsed),
    overtimeMs: Math.max(0, elapsed - targetMs),
    reached,
    alerted: !!t && t.alertedAtMs != null,
    fraction: targetMs ? Math.min(1, elapsed / targetMs) : 0,
  };
}

/** True once per timer run: the target was reached and the alert has not been recorded yet. */
export function needsAlert(timer, targetSeconds, nowMs) {
  const v = timerView(timer, targetSeconds, nowMs);
  return v.reached && !v.alerted;
}
