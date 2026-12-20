// Pure helpers for activities (plan items) during a running home session.

/**
 * 'reps'  : repetitions only, no timer (exercise.repsOnly with a repetition target).
 * 'timed' : has a duration target and a timer; may also have a repetition target.
 */
export function activityKind(item) {
  const reps = Number(item && item.targetRepetitions) > 0;
  return item && item.exercise && item.exercise.repsOnly && reps ? 'reps' : 'timed';
}

const FINISHED = ['completed', 'partial', 'skipped'];
export const progressStatus = (item) => (item && item.progress && FINISHED.includes(item.progress.status) ? item.progress.status : null);

/** Counts for the overall progress display. "finished" = completed, partial or skipped. */
export function sessionProgress(items) {
  let completed = 0, partial = 0, skipped = 0;
  for (const i of items) {
    const s = progressStatus(i);
    if (s === 'completed') completed++;
    else if (s === 'partial') partial++;
    else if (s === 'skipped') skipped++;
  }
  const finished = completed + partial + skipped;
  return { total: items.length, completed, partial, skipped, finished, remaining: items.length - finished };
}

/** The activity to show: the one with a live timer, else the first not yet finished, else null. */
export function pickActivity(items, preferredId = null) {
  const pending = items.filter((i) => !progressStatus(i));
  const preferred = items.find((i) => i.id === preferredId);
  if (preferred) return preferred;
  return pending.find((i) => i.timer) || pending[0] || null;
}

/** Turns stored activity progress into the result shape finishHomeSession expects. */
export function resultFromProgress(item) {
  const status = progressStatus(item);
  if (!status) return null;
  return {
    planExerciseId: item.id, status,
    actualDurationSeconds: Number(item.progress.actualDurationSeconds) || 0,
    actualRepetitions: item.progress.actualRepetitions ?? null,
    feedback: item.progress.feedback ?? null,
  };
}
