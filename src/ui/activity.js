// The activity being worked on during a home session: instructions, timer and explicit
// Complete / Partly done / Skip actions. Reaching the target time only changes how the timer looks;
// an activity is finished only when the user presses a button.

import { activityKind, progressStatus } from '../core/activity.js';
import { CATEGORY_LABELS, PHASE_LABELS } from '../core/constants.js';
import { FEEDBACK, FEEDBACK_LABELS, canProgress, describeProgression } from '../core/progression.js';
import { markAlerted, needsAlert, timerView } from '../core/timer.js';
import { notifyTargetReached, primeAudio } from './alert.js';
import { act, btn, chip, h, toast } from './dom.js';
import { fmtClock, fmtDuration, targetText } from './format.js';
import { instructionsView } from './instructions.js';

const PHASE_TEXT = { stopped: 'Not started', running: 'Running', paused: 'Paused', finished: 'Target reached' };
const NOTE_TEXT = {
  stopped: 'Timer is stopped. Read the instructions, then press Start when you are ready.',
  running: '',
  paused: 'Timer paused. Press Resume to carry on.',
  finished: 'Target time reached. Keep going if you like, or press Complete activity when you are done. Nothing is completed automatically.',
};
const setText = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const name = (item) => (item.exercise ? item.exercise.name : 'Unavailable exercise');

/** Label for an activity in the session list. */
export function activityStatusLabel(item) {
  const s = progressStatus(item);
  if (s) return { completed: 'Done', partial: 'Partial', skipped: 'Skipped' }[s];
  if (item.timer) return item.timer.status === 'running' ? 'Timer running' : 'Timer paused';
  return 'To do';
}

export function activityCard(ctx, plan, item, position, total) {
  const done = progressStatus(item);
  const ex = item.exercise;
  const kind = activityKind(item);
  return h('div', { class: `activity${done ? ` is-${done}` : ''}` },
    h('p', { class: 'muted' }, `Activity ${position} of ${total}`),
    h('div', { class: 'item-head' }, h('h3', null, name(item)), h('span', { class: 'target' }, targetText(item))),
    h('div', { class: 'chips small' }, chip(PHASE_LABELS[item.phase] || item.phase), ex && chip(CATEGORY_LABELS[ex.category])),
    h('details', {
      class: 'how-box', open: ctx.state.instructionsOpen !== false,
      ontoggle: (ev) => { ctx.state.instructionsOpen = ev.target.open; },
    }, h('summary', null, 'Instructions'), instructionsView(ex)),
    done ? finishedSummary(ctx, plan, item) : h('div', null,
      kind === 'reps' ? repsTarget(item) : timerPanel(ctx, plan, item),
      resultControls(ctx, plan, item, kind)));
}

function repsTarget(item) {
  return h('div', { class: 'reps-target' },
    h('div', { class: 'timer-clock' }, `${item.targetRepetitions} reps`),
    h('p', { class: 'muted' }, 'Repetitions only. There is no timer for this activity.'));
}

function finishedSummary(ctx, plan, item) {
  const p = item.progress;
  const text = p.status === 'skipped' ? 'Skipped'
    : `${p.status === 'partial' ? 'Partly done' : 'Done'}: ${fmtDuration(p.actualDurationSeconds)}${p.actualRepetitions ? `, ${p.actualRepetitions} reps` : ''}`;
  return h('div', { class: 'result-box' },
    h('p', null, h('strong', null, text)),
    feedbackRow(ctx, plan, item),
    h('div', { class: 'row btns wrap' },
      btn('Next activity', async () => { ctx.state.activeItemId = null; await ctx.refresh(); }, { primary: true }),
      btn('Reopen', async () => { await ctx.service.reopenActivity(plan.id, item.id); await ctx.refresh(); })));
}

/**
 * Too easy / Suitable / Too hard. Shown only for finished exercises that can progress (never skipped
 * ones, and never warm-up, mobility or recovery). The rating is applied when the session is finished.
 */
function feedbackRow(ctx, plan, item) {
  const ex = item.exercise;
  if (!ex || !canProgress(ex) || item.progress.status === 'skipped') return null;
  const current = item.progress.feedback || null;
  return h('div', { class: 'feedback' },
    h('p', { class: 'strong-label' }, 'How was this exercise?'),
    h('div', { class: 'chips', role: 'group', 'aria-label': 'How was this exercise?' }, FEEDBACK.map((f) => h('button', {
      type: 'button', class: `tab-chip${current === f ? ' on' : ''}`, 'aria-pressed': String(current === f),
      onclick: act(async () => { await ctx.service.setActivityFeedback(plan.id, item.id, current === f ? null : f); await ctx.refresh(); }),
    }, FEEDBACK_LABELS[f]))),
    h('p', { class: 'fineprint' }, `${describeProgression(ex)} Optional: tap again to clear.`));
}

function resultControls(ctx, plan, item, kind) {
  const minutes = h('input', { type: 'number', min: 0, step: 0.25, inputmode: 'decimal', placeholder: kind === 'reps' ? 'planned' : 'timer', 'aria-label': 'Minutes done' });
  const reps = h('input', { type: 'number', min: 0, step: 1, inputmode: 'numeric', placeholder: item.targetRepetitions ?? '-', 'aria-label': 'Repetitions done' });
  const values = () => ({
    actualDurationSeconds: minutes.value === '' ? undefined : Math.round(Math.max(0, parseFloat(minutes.value) || 0) * 60),
    actualRepetitions: reps.value === '' ? undefined : Math.max(0, parseInt(reps.value, 10) || 0),
  });
  const finish = (status) => async () => {
    await ctx.service.completeActivity(plan.id, item.id, { status, ...values(), at: Date.now() });
    ctx.state.activeItemId = null;
    toast(status === 'completed' ? 'Activity completed' : 'Recorded as partly done');
    await ctx.refresh();
  };
  return h('div', { class: 'result' },
    h('div', { class: 'row fields' },
      h('label', null, 'Minutes done', minutes),
      h('label', null, 'Reps done', reps)),
    h('p', { class: 'fineprint' }, kind === 'reps'
      ? 'Leave blank to record the planned time and your target repetitions.'
      : 'Leave blank to use the timer\'s time and your target repetitions.'),
    h('div', { class: 'row btns wrap' },
      btn('Complete activity', finish('completed'), { primary: true, small: false }),
      btn('Partly done', finish('partial')),
      btn('Skip activity', async () => {
        await ctx.service.skipActivity(plan.id, item.id);
        ctx.state.activeItemId = null;
        await ctx.refresh();
      }, { danger: true })));
}

function timerPanel(ctx, plan, item) {
  const target = item.targetDurationSeconds;
  let timer = item.timer; // snapshot from the last render; elapsed time is always derived from timestamps
  const badge = h('span', { class: 'timer-badge' });
  const clock = h('div', { class: 'timer-clock', role: 'timer', 'aria-label': 'Activity timer' });
  const clockLabel = h('div', { class: 'timer-label' });
  const bar = h('progress', { max: 1, value: 0, 'aria-hidden': 'true' });
  const stats = h('p', { class: 'muted timer-stats' });
  const note = h('p', { class: 'timer-note', role: 'status' });

  const act = (fn) => async () => { await fn(); await ctx.refresh(); };
  const at = () => ({ at: Date.now() });
  const controls = !timer
    ? [btn('Start', act(async () => { primeAudio(); await ctx.service.startActivityTimer(plan.id, item.id, at()); }), { primary: true, small: false })]
    : [
      timer.status === 'running'
        ? btn('Pause', act(() => ctx.service.pauseActivityTimer(plan.id, item.id, at())), { small: false })
        : btn('Resume', act(async () => { primeAudio(); await ctx.service.resumeActivityTimer(plan.id, item.id, at()); }), { primary: true, small: false }),
      btn('Reset', async () => {
        if (timerView(timer, target, Date.now()).elapsedMs >= 10000 && !confirm('Reset the timer to zero?')) return;
        await ctx.service.resetActivityTimer(plan.id, item.id);
        await ctx.refresh();
      }),
    ];

  const root = h('div', { class: 'timer', 'data-phase': 'stopped' },
    h('div', { class: 'timer-top' }, badge, h('span', { class: 'muted' }, `Target ${fmtClock(target * 1000)}`)),
    clock, clockLabel, bar, stats, note,
    h('div', { class: 'row btns wrap' }, controls));

  const paint = (now) => {
    const v = timerView(timer, target, now);
    root.setAttribute('data-phase', v.phase);
    setText(badge, PHASE_TEXT[v.phase] + (v.phase === 'finished' && !v.running ? ' (paused)' : ''));
    setText(clock, v.reached ? `+${fmtClock(v.overtimeMs)}` : fmtClock(v.remainingMs, 'ceil'));
    setText(clockLabel, v.reached ? 'Over target' : v.phase === 'stopped' ? 'Target time' : 'Remaining');
    setText(stats, `Elapsed ${fmtClock(v.elapsedMs)} of ${fmtClock(v.targetMs)}`);
    bar.value = v.fraction;
    setText(note, NOTE_TEXT[v.phase]);
    return v;
  };

  const check = (now) => {
    paint(now);
    if (!needsAlert(timer, target, now)) return;
    timer = markAlerted(timer, now); // alert once per run; persisted so a reload does not repeat it
    notifyTargetReached();
    toast(`Target time reached: ${name(item)}`);
    ctx.service.acknowledgeTimerAlert(plan.id, item.id, { at: now }).catch((e) => console.warn('Could not save alert state', e));
  };

  check(Date.now());
  if (timer && timer.status === 'running') {
    // The interval only refreshes the display. Time comes from timestamps, so a throttled or
    // suspended page shows the right value the moment it wakes (visibilitychange).
    const born = Date.now();
    let seen = false;
    const tick = () => {
      if (root.isConnected) seen = true;
      else if (seen || Date.now() - born > 3000) { clearInterval(id); document.removeEventListener('visibilitychange', tick); return; }
      check(Date.now());
    };
    const id = setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
  }
  return root;
}
