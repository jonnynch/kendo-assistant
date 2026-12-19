import { CATEGORY_LABELS, EQUIPMENT_LABELS, INTENSITY_LABELS, PHASES, PHASE_LABELS } from '../core/constants.js';
import { MAX_MINUTES, MIN_MINUTES } from '../core/engine.js';
import { btn, chip, h, toast } from './dom.js';
import { dojoCard } from './components.js';
import { dojoForm, keikoDialog, pickExerciseDialog, travelDialog } from './dialogs.js';
import { fmtDateLong, fmtDateShort, fmtDuration, fmtMinutes, targetText } from './format.js';

export async function todayView(ctx) {
  const { service, state } = ctx;
  const date = state.date;
  let pd = await service.planForDate(date);
  if (!pd) pd = await service.createPlan(date, {});
  const [eq, dojo, next] = await Promise.all([service.effectiveEquipment(date), service.upcomingDojo(date), service.nextOverride(date)]);

  return h('div', { class: 'view' },
    h('header', { class: 'page-head' }, h('h1', null, fmtDateLong(date))),
    equipmentStrip(ctx, eq, next),
    planSection(ctx, pd, eq),
    dojoSection(ctx, dojo));
}

// ---------- equipment ----------
function equipmentStrip(ctx, eq, next) {
  const o = eq.override;
  const source = o
    ? `Temporary setting${o.endDate ? ` until ${fmtDateShort(o.endDate)}` : ' (no end date)'}${o.notes ? `: ${o.notes}` : ''}`
    : 'Your normal equipment';
  return h('section', { class: `strip${o ? ' travelling' : ''}` },
    h('div', null,
      h('p', { class: 'strip-title' }, 'Equipment used for today\'s plan'),
      h('div', { class: 'chips' }, eq.equipment.map((e) => chip(EQUIPMENT_LABELS[e]))),
      h('p', { class: 'muted' }, source),
      !o && next && h('p', { class: 'muted' }, `Temporary equipment starts ${fmtDateShort(next.startDate)}.`)),
    h('div', { class: 'row btns' },
      o ? [btn('Edit', () => travelDialog(ctx, o)), btn("I'm back", async () => {
        await ctx.service.endOverride(o.id, ctx.state.date);
        toast('Back to your normal equipment');
        await ctx.refresh();
      })] : btn("I'm travelling", () => travelDialog(ctx))));
}

// ---------- plan ----------
function planSection(ctx, pd, eq) {
  const { plan } = pd;
  if (plan.status === 'started') return executionCard(ctx, pd);
  if (plan.status === 'completed' || plan.status === 'partial') return doneCard(ctx, pd);
  if (plan.status === 'skipped') return skippedCard(ctx, pd);
  return recommendationCard(ctx, pd, eq);
}

function exerciseDetails(item) {
  const ex = item.exercise;
  if (!ex) return null;
  return h('details', null,
    h('summary', null, 'How to'),
    h('p', null, ex.instructions || ex.description),
    ex.safetyNotes && h('p', { class: 'safety' }, `Safety: ${ex.safetyNotes}`),
    ex.videoUrl && h('p', null, h('a', { href: ex.videoUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Watch video')));
}

function itemRow(item) {
  const ex = item.exercise;
  return h('li', { class: `item phase-${item.phase}` },
    h('div', { class: 'item-head' },
      h('strong', null, ex ? ex.name : 'Unavailable exercise'),
      h('span', { class: 'target' }, targetText(item))),
    h('div', { class: 'chips small' }, ex && chip(CATEGORY_LABELS[ex.category]), ex && chip(INTENSITY_LABELS[ex.intensity])),
    exerciseDetails(item));
}

function groupedItems(items) {
  const out = [];
  for (const phase of PHASES) {
    const group = items.filter((i) => i.phase === phase);
    if (!group.length) continue;
    out.push(h('h3', { class: 'phase' }, PHASE_LABELS[phase]), h('ol', { class: 'items' }, group.map(itemRow)));
  }
  return out;
}

function minutesForm(ctx, plan) {
  const input = h('input', { type: 'number', min: MIN_MINUTES, max: MAX_MINUTES, step: 1, value: plan.availableMinutes, inputmode: 'numeric', 'aria-label': 'Available minutes' });
  const update = async () => {
    const minutes = Math.round(Number(input.value));
    if (!(minutes >= MIN_MINUTES && minutes <= MAX_MINUTES)) { toast(`Enter between ${MIN_MINUTES} and ${MAX_MINUTES} minutes`); return; }
    if (plan.status === 'customised' && !confirm('Changing the time rebuilds the session and replaces your customisations. Continue?')) return;
    await ctx.service.regeneratePlan(plan.id, { minutes, bumpVariant: false });
    ctx.state.edit = null;
    await ctx.refresh();
  };
  return h('div', { class: 'minutes' },
    h('label', null, 'Time available (minutes)', input),
    btn('Update', update));
}

function recommendationCard(ctx, pd, eq) {
  const { plan, items } = pd;
  const editing = ctx.state.edit && ctx.state.edit.planId === plan.id;
  return h('section', { class: 'card plan' },
    h('div', { class: 'plan-head' },
      h('div', null, h('p', { class: 'muted' }, plan.status === 'customised' ? 'Your customised session' : 'Recommended session'), h('h2', null, plan.objective)),
      h('div', { class: 'big-time' }, fmtMinutes(plan.estimatedDurationSeconds))),
    minutesForm(ctx, plan),
    h('p', { class: 'reason' }, plan.recommendationReason),
    editing ? editList(ctx, plan, eq) : groupedItems(items),
    !items.length && h('p', { class: 'muted' }, 'No exercises match right now. Add one below or enable exercises in the library.'),
    editing ? editBar(ctx, plan, eq) : h('div', { class: 'row btns wrap' },
      btn('Start session', async () => { await ctx.service.startPlan(plan.id); await ctx.refresh(); }, { primary: true, small: false, disabled: !items.length }),
      btn('Customise', () => { ctx.state.edit = { planId: plan.id, items: items.map(toEditItem) }; return ctx.refresh(); }),
      btn('Regenerate', async () => {
        if (plan.status === 'customised' && !confirm('Regenerating replaces your customisations. Continue?')) return;
        await ctx.service.regeneratePlan(plan.id);
        await ctx.refresh();
      }),
      btn('Rest day', async () => { await ctx.service.markRestDay(ctx.state.date); await ctx.refresh(); }),
      btn('Skip', async () => { await ctx.service.skipPlan(plan.id); await ctx.refresh(); })),
    h('p', { class: 'fineprint' }, 'General training guidance, not medical advice. Warm up first and stop if something hurts.'));
}

// ---------- customising ----------
const toEditItem = (i) => ({
  exerciseId: i.exerciseId, name: i.exercise ? i.exercise.name : 'Unavailable exercise', category: i.exercise ? i.exercise.category : 'conditioning',
  phase: i.phase, targetDurationSeconds: i.targetDurationSeconds, targetRepetitions: i.targetRepetitions, notes: i.notes || '',
});
const fromExercise = (ex, phase = 'main') => ({
  exerciseId: ex.id, name: ex.name, category: ex.category, phase,
  targetDurationSeconds: Math.round(ex.defaultDurationSeconds), targetRepetitions: ex.defaultRepetitions ?? null, notes: '',
});

function editList(ctx, plan, eq) {
  const e = ctx.state.edit;
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= e.items.length) return; [e.items[i], e.items[j]] = [e.items[j], e.items[i]]; return ctx.refresh(); };
  return h('ol', { class: 'items edit' }, e.items.map((it, i) => h('li', { class: 'item' },
    h('div', { class: 'item-head' }, h('strong', null, it.name), chip(PHASE_LABELS[it.phase])),
    h('div', { class: 'row fields' },
      h('label', null, 'Minutes', h('input', {
        type: 'number', min: 0.5, step: 0.25, value: +(it.targetDurationSeconds / 60).toFixed(2),
        oninput: (ev) => { const v = parseFloat(ev.target.value); if (v > 0) it.targetDurationSeconds = Math.round(v * 60); },
      })),
      h('label', null, 'Reps', h('input', {
        type: 'number', min: 1, step: 1, value: it.targetRepetitions ?? '', placeholder: '-',
        oninput: (ev) => { const v = parseInt(ev.target.value, 10); it.targetRepetitions = v > 0 ? v : null; },
      }))),
    h('div', { class: 'row btns' },
      btn('Up', () => move(i, -1), { disabled: i === 0 }),
      btn('Down', () => move(i, 1), { disabled: i === e.items.length - 1 }),
      btn('Replace', () => pickExerciseDialog(ctx, {
        title: `Replace ${it.name}`, equipment: eq.equipment,
        onPick: async (ex) => { e.items[i] = fromExercise(ex, it.phase); await ctx.refresh(); },
      })),
      btn('Remove', () => { e.items.splice(i, 1); return ctx.refresh(); }, { danger: true })))));
}

function editBar(ctx, plan, eq) {
  const e = ctx.state.edit;
  return h('div', { class: 'row btns wrap' },
    btn('Add exercise', () => pickExerciseDialog(ctx, {
      title: 'Add exercise', equipment: eq.equipment,
      onPick: async (ex) => {
        let at = e.items.length;
        while (at > 0 && e.items[at - 1].phase === 'cooldown') at--;
        e.items.splice(at, 0, fromExercise(ex));
        await ctx.refresh();
      },
    })),
    btn('Save changes', async () => {
      if (!e.items.length && !confirm('The session has no exercises. Save anyway?')) return;
      await ctx.service.savePlanItems(plan.id, e.items);
      ctx.state.edit = null;
      toast('Session saved');
      await ctx.refresh();
    }, { primary: true }),
    btn('Discard', () => { ctx.state.edit = null; return ctx.refresh(); }));
}

// ---------- running a session ----------
function executionCard(ctx, pd) {
  const { plan, items } = pd;
  const rows = items.map((item) => {
    const status = h('select', { value: 'skipped', 'aria-label': 'Status' },
      h('option', { value: 'skipped' }, 'Not done'), h('option', { value: 'partial' }, 'Partial'), h('option', { value: 'completed' }, 'Done'));
    const minutes = h('input', { type: 'number', min: 0, step: 0.25, value: +(item.targetDurationSeconds / 60).toFixed(2), 'aria-label': 'Minutes done' });
    const reps = h('input', { type: 'number', min: 0, step: 1, value: item.targetRepetitions ?? '', placeholder: '-', 'aria-label': 'Reps done' });
    return { item, status, minutes, reps };
  });
  const planned = items.reduce((a, i) => a + i.targetDurationSeconds, 0);
  const elapsed = plan.startedAt ? Math.round((Date.now() - Date.parse(plan.startedAt)) / 60000) : 0;
  const total = h('input', { type: 'number', min: 1, step: 1, value: elapsed >= 1 && elapsed <= 180 ? elapsed : Math.round(planned / 60), 'aria-label': 'Total minutes' });
  const notes = h('textarea', { rows: 2, placeholder: 'How did it go?' });

  const finish = async () => {
    const results = rows.map((r) => ({
      planExerciseId: r.item.id, status: r.status.value,
      actualDurationSeconds: r.status.value === 'skipped' ? 0 : Math.round(parseFloat(r.minutes.value || '0') * 60),
      actualRepetitions: r.reps.value === '' ? null : parseInt(r.reps.value, 10),
    }));
    const res = await ctx.service.finishHomeSession(plan.id, { results, actualDurationSeconds: Math.round(parseFloat(total.value || '0') * 60), notes: notes.value.trim() });
    toast(res.session ? 'Session recorded' : 'Nothing was marked done, so this counts as skipped');
    await ctx.refresh();
  };

  return h('section', { class: 'card plan running' },
    h('p', { class: 'muted' }, 'Session in progress'),
    h('h2', null, plan.objective),
    h('p', { class: 'muted' }, 'Mark what you did. Anything left as "Not done" is recorded as skipped.'),
    btn('Mark all done', () => { rows.forEach((r) => { r.status.value = 'completed'; }); }),
    h('ol', { class: 'items' }, rows.map((r) => h('li', { class: 'item' },
      h('div', { class: 'item-head' }, h('strong', null, r.item.exercise ? r.item.exercise.name : 'Unavailable exercise'), h('span', { class: 'target' }, `Target ${targetText(r.item)}`)),
      h('div', { class: 'row fields' }, h('label', null, 'Status', r.status), h('label', null, 'Minutes', r.minutes), h('label', null, 'Reps', r.reps)),
      exerciseDetails(r.item)))),
    h('div', { class: 'field' }, h('label', null, 'Total time (minutes)', total)),
    h('div', { class: 'field' }, h('label', null, 'Notes', notes)),
    h('div', { class: 'row btns wrap' },
      btn('Finish session', finish, { primary: true, small: false }),
      btn('Back to plan', async () => { await ctx.service.unstartPlan(plan.id); await ctx.refresh(); }),
      btn('Skip session', async () => { if (confirm('Skip this session? It will not count as training.')) { await ctx.service.skipPlan(plan.id); await ctx.refresh(); } }, { danger: true })));
}

function doneCard(ctx, pd) {
  const { plan, session } = pd;
  const done = (session?.exercises || []).filter((e) => e.status !== 'skipped');
  return h('section', { class: 'card plan done' },
    h('p', { class: 'muted' }, plan.status === 'completed' ? 'Session completed' : 'Session partly completed'),
    h('h2', null, plan.objective),
    session && h('p', null, `${fmtDuration(session.actualDurationSeconds)} recorded. ${done.length} of ${session.exercises.length} exercises done.`),
    session?.notes && h('p', { class: 'muted' }, session.notes),
    h('ul', { class: 'plain' }, (session?.exercises || []).map((e) => h('li', { class: e.status === 'skipped' ? 'skipped' : '' },
      `${e.exerciseNameSnapshot}: ${e.status === 'skipped' ? 'skipped' : `${fmtDuration(e.actualDurationSeconds)}${e.actualRepetitions ? `, ${e.actualRepetitions} reps` : ''}${e.status === 'partial' ? ' (partial)' : ''}`}`))),
    btn('Plan another session', async () => { await ctx.service.createPlan(ctx.state.date, {}); await ctx.refresh(); }));
}

function skippedCard(ctx, pd) {
  const rest = pd.plan.skipReason === 'rest';
  return h('section', { class: 'card plan' },
    h('h2', null, rest ? 'Rest day' : 'Session skipped'),
    h('p', { class: 'muted' }, rest ? 'Rest is part of training. This day is not counted as a session.' : 'Skipped sessions are not counted as training.'),
    btn('Plan a session anyway', async () => { await ctx.service.createPlan(ctx.state.date, {}); await ctx.refresh(); }, { primary: true }));
}

// ---------- dojo ----------
function dojoSection(ctx, { overdue, upcoming }) {
  const shown = [...overdue, ...upcoming].slice(0, 4);
  return h('section', { class: 'card' },
    h('div', { class: 'section-head' }, h('h2', null, 'Dojo'),
      h('div', { class: 'row btns' }, btn('Plan session', () => dojoForm(ctx)), btn('Record keiko', () => keikoDialog(ctx)))),
    shown.length ? shown.map((p) => dojoCard(ctx, p)) : h('p', { class: 'muted' }, 'No dojo sessions planned. Plan one and the recommendations will take it into account.'),
    overdue.length + upcoming.length > shown.length && h('p', { class: 'muted' }, `${overdue.length + upcoming.length - shown.length} more in History.`));
}
