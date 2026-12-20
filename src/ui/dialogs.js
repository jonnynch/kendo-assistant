import {
  CATEGORIES, CATEGORY_LABELS, DIFFICULTY_LABELS, DOJO_TYPES, DOJO_TYPE_LABELS, EQUIPMENT, EQUIPMENT_LABELS, INTENSITY_LABELS,
} from '../core/constants.js';
import { addDays } from '../core/dates.js';
import { exerciseIsCompatible } from '../core/equipment.js';
import { joinLines, parseLines } from '../core/instructions.js';
import { btn, h, toast } from './dom.js';

const opts = (labels, keys, numeric) => keys.map((k) => ({ value: numeric ? Number(k) : k, label: labels[k] }));
export const INTENSITY_OPTIONS = opts(INTENSITY_LABELS, [1, 2, 3], true);

function renderField(f) {
  const id = `f_${f.name}_${Math.random().toString(36).slice(2, 7)}`;
  let input, get;
  if (f.type === 'textarea') {
    input = h('textarea', { id, rows: f.rows || 3, value: f.value ?? '' });
    get = () => input.value.trim();
  } else if (f.type === 'select') {
    input = h('select', { id, value: String(f.value ?? '') }, f.options.map((o) => h('option', { value: String(o.value) }, o.label)));
    get = () => (f.numeric ? Number(input.value) : input.value);
  } else if (f.type === 'checks') {
    const boxes = f.options.map((o) => ({ o, el: h('input', { type: 'checkbox', checked: (f.value || []).includes(o.value), disabled: !!o.locked }) }));
    input = h('div', { class: 'checks' }, boxes.map((b) => h('label', { class: 'check' }, b.el, ` ${b.o.label}`)));
    get = () => boxes.filter((b) => b.el.checked).map((b) => b.o.value);
  } else {
    input = h('input', { id, type: f.type || 'text', value: f.value ?? '', required: f.required, min: f.min, max: f.max, step: f.step, placeholder: f.placeholder, inputmode: f.type === 'number' ? 'decimal' : null });
    get = () => {
      const v = input.value.trim();
      if (f.type === 'number') return v === '' ? null : Number(v);
      return v === '' ? (f.required ? '' : null) : v;
    };
  }
  const label = f.type === 'checks' ? h('span', { class: 'lbl' }, f.label) : h('label', { for: id }, f.label);
  return { el: h('div', { class: 'field' }, label, input, f.hint && h('small', null, f.hint)), get };
}

/** Modal form. `onSubmit(values)` may throw; the message is shown inline and the dialog stays open. */
export function openForm({ title, intro, fields, submitLabel = 'Save', onSubmit, extra }) {
  const dlg = h('dialog', { class: 'dlg' });
  const err = h('p', { class: 'error', role: 'alert' });
  const rendered = fields.map((f) => [f.name, renderField(f)]);
  const form = h('form', { method: 'dialog' },
    h('h2', null, title),
    intro && h('p', { class: 'muted' }, intro),
    rendered.map(([, r]) => r.el),
    err,
    h('div', { class: 'row btns end' },
      extra,
      h('button', { type: 'button', class: 'btn', onclick: () => dlg.close() }, 'Cancel'),
      h('button', { type: 'submit', class: 'btn primary' }, submitLabel)));
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    err.textContent = '';
    const values = Object.fromEntries(rendered.map(([name, r]) => [name, r.get()]));
    try { await onSubmit(values); dlg.close(); } catch (e) { err.textContent = e && e.message ? e.message : 'Could not save'; }
  });
  dlg.append(form);
  dlg.addEventListener('close', () => dlg.remove());
  document.body.append(dlg);
  dlg.showModal();
  return dlg;
}

const done = (ctx, msg) => { if (msg) toast(msg); return ctx.refresh(); };

export function dojoForm(ctx, existing = null) {
  openForm({
    title: existing ? 'Edit planned dojo session' : 'Plan a dojo session',
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true, value: existing?.date || ctx.state.date },
      { name: 'startTime', label: 'Start time (optional)', type: 'time', value: existing?.startTime || '' },
      { name: 'expectedDurationMinutes', label: 'Expected duration (minutes)', type: 'number', min: 5, step: 5, required: true, value: existing?.expectedDurationMinutes ?? 90 },
      { name: 'sessionType', label: 'Session type', type: 'select', value: existing?.sessionType || 'keiko', options: opts(DOJO_TYPE_LABELS, DOJO_TYPES) },
      { name: 'expectedIntensity', label: 'Expected intensity', type: 'select', numeric: true, value: existing?.expectedIntensity ?? 2, options: INTENSITY_OPTIONS },
      { name: 'notes', label: 'Notes (optional)', type: 'textarea', value: existing?.notes || '' },
    ],
    onSubmit: async (v) => {
      if (existing) await ctx.service.updatePlannedDojo(existing.id, v);
      else await ctx.service.planDojo(v);
      await done(ctx, existing ? 'Session updated' : 'Dojo session planned');
    },
  });
}

export function rescheduleDialog(ctx, p) {
  openForm({
    title: 'Reschedule dojo session',
    fields: [
      { name: 'date', label: 'New date', type: 'date', required: true, value: p.date < ctx.state.date ? ctx.state.date : p.date },
      { name: 'startTime', label: 'Start time (optional)', type: 'time', value: p.startTime || '' },
    ],
    onSubmit: async (v) => { await ctx.service.rescheduleDojo(p.id, v); await done(ctx, 'Rescheduled'); },
  });
}

export function completeDojoDialog(ctx, p) {
  openForm({
    title: 'Mark dojo session completed',
    intro: 'This creates your actual training record. Adjust anything that differed from the plan.',
    submitLabel: 'Record keiko',
    fields: [
      { name: 'minutes', label: 'Actual duration (minutes)', type: 'number', min: 1, step: 5, required: true, value: p.expectedDurationMinutes },
      { name: 'intensity', label: 'How hard was it?', type: 'select', numeric: true, value: p.expectedIntensity, options: INTENSITY_OPTIONS },
      { name: 'notes', label: 'Notes (optional)', type: 'textarea', value: p.notes || '' },
    ],
    onSubmit: async (v) => {
      await ctx.service.completePlannedDojo(p.id, { actualDurationSeconds: Math.round(v.minutes * 60), intensity: v.intensity, notes: v.notes || '' });
      await done(ctx, 'Keiko recorded');
    },
  });
}

export function keikoDialog(ctx) {
  openForm({
    title: 'Record dojo keiko',
    intro: 'Log keiko you did, whether or not it was planned.',
    submitLabel: 'Record keiko',
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true, value: ctx.state.date },
      { name: 'durationMinutes', label: 'Duration (minutes)', type: 'number', min: 1, step: 5, required: true, value: 90 },
      { name: 'intensity', label: 'Intensity', type: 'select', numeric: true, value: 2, options: INTENSITY_OPTIONS },
      { name: 'notes', label: 'Notes (optional)', type: 'textarea' },
    ],
    onSubmit: async (v) => { await ctx.service.recordDojoKeiko({ ...v, notes: v.notes || '' }); await done(ctx, 'Keiko recorded'); },
  });
}

const equipmentOptions = () => EQUIPMENT.map((e) => ({ value: e, label: EQUIPMENT_LABELS[e], locked: e === 'bodyweight' }));

export function travelDialog(ctx, existing = null) {
  const date = ctx.state.date;
  openForm({
    title: existing ? 'Edit temporary equipment' : "I'm travelling",
    intro: 'Choose what you will have access to. Your normal equipment settings are not changed, and they return automatically after the end date.',
    fields: [
      { name: 'startDate', label: 'Start date', type: 'date', required: true, value: existing?.startDate || date },
      { name: 'endDate', label: 'End date (leave empty if unknown)', type: 'date', value: existing?.endDate || '' },
      { name: 'availableEquipment', label: 'Available equipment', type: 'checks', value: existing?.availableEquipment || ['bodyweight'], options: equipmentOptions() },
      { name: 'notes', label: 'Notes (optional)', type: 'textarea', rows: 2, value: existing?.notes || '' },
    ],
    onSubmit: async (v) => {
      const data = { startDate: v.startDate, endDate: v.endDate || null, availableEquipment: v.availableEquipment, notes: v.notes || '' };
      if (existing) await ctx.service.updateOverride(existing.id, data);
      else await ctx.service.addOverride(data);
      await done(ctx, 'Equipment updated');
    },
  });
}

export function exerciseForm(ctx, existing = null) {
  const tagOptions = [{ value: 'warmup', label: 'Warm-up' }, { value: 'cooldown', label: 'Cool-down' }];
  openForm({
    title: existing ? 'Edit exercise' : 'Add custom exercise',
    fields: [
      { name: 'name', label: 'Name', required: true, value: existing?.name || '' },
      { name: 'category', label: 'Category', type: 'select', value: existing?.category || 'technique', options: opts(CATEGORY_LABELS, CATEGORIES) },
      { name: 'description', label: 'Description', type: 'textarea', value: existing?.description || '' },
      { name: 'purpose', label: 'Purpose (optional)', value: existing?.purpose || '', hint: 'Why do this exercise?' },
      { name: 'startingPosition', label: 'Starting position (optional)', type: 'textarea', rows: 2, value: existing?.startingPosition || '' },
      { name: 'steps', label: 'Steps (one per line)', type: 'textarea', rows: 5, value: joinLines(existing?.steps), hint: 'Numbers are added for you.' },
      { name: 'keyPoints', label: 'Key technical points (one per line)', type: 'textarea', rows: 3, value: joinLines(existing?.keyPoints) },
      { name: 'commonMistakes', label: 'Common mistakes (one per line)', type: 'textarea', rows: 3, value: joinLines(existing?.commonMistakes) },
      { name: 'instructions', label: 'Other instructions (free text)', type: 'textarea', rows: 3, value: existing?.instructions || '', hint: 'Shown on its own if there are no steps, or as notes next to them.' },
      { name: 'minutes', label: 'Suggested duration (minutes)', type: 'number', min: 0.5, step: 0.25, required: true, value: existing ? +(existing.defaultDurationSeconds / 60).toFixed(2) : 3 },
      { name: 'reps', label: 'Suggested repetitions (optional)', type: 'number', min: 1, step: 1, value: existing?.defaultRepetitions ?? '' },
      { name: 'repsOnly', label: 'Tracking', type: 'checks', value: existing?.repsOnly ? ['repsOnly'] : [], options: [{ value: 'repsOnly', label: 'Count repetitions only (no timer during a session)' }] },
      { name: 'difficulty', label: 'Difficulty', type: 'select', numeric: true, value: existing?.difficulty ?? 1, options: opts(DIFFICULTY_LABELS, [1, 2, 3], true) },
      { name: 'intensity', label: 'Intensity', type: 'select', numeric: true, value: existing?.intensity ?? 2, options: INTENSITY_OPTIONS },
      { name: 'equipment', label: 'Equipment needed', type: 'checks', value: existing?.equipment || ['bodyweight'], options: equipmentOptions() },
      { name: 'progressionKind', label: 'How it progresses', type: 'select', value: existing?.progressionKind || '', options: [
        { value: '', label: 'Automatic (repetitions if it has a target, otherwise duration)' },
        { value: 'reps', label: 'More repetitions' }, { value: 'duration', label: 'Longer duration' }, { value: 'none', label: 'Never progress' },
      ], hint: 'Warm-up, cool-down and recovery exercises never progress.' },
      { name: 'tags', label: 'Can be used as (recovery exercises)', type: 'checks', value: existing?.tags || [], options: tagOptions },
      { name: 'videoUrl', label: 'Video URL (optional)', type: 'url', value: existing?.videoUrl || '' },
      { name: 'safetyNotes', label: 'Safety notes', type: 'textarea', rows: 2, value: existing?.safetyNotes || '' },
    ],
    onSubmit: async (v) => {
      await ctx.service.saveExercise({
        ...(existing ? { id: existing.id } : {}),
        name: v.name, category: v.category, description: v.description || '', instructions: v.instructions || '',
        purpose: v.purpose || '', startingPosition: v.startingPosition || '',
        steps: parseLines(v.steps), keyPoints: parseLines(v.keyPoints), commonMistakes: parseLines(v.commonMistakes),
        defaultDurationSeconds: Math.round((v.minutes || 1) * 60), defaultRepetitions: v.reps || null, repsOnly: v.repsOnly.includes('repsOnly'),
        difficulty: v.difficulty, intensity: v.intensity, equipment: v.equipment.length ? v.equipment : ['bodyweight'],
        progressionKind: v.progressionKind || null,
        tags: v.tags, videoUrl: v.videoUrl || null, safetyNotes: v.safetyNotes || '',
      });
      await done(ctx, 'Exercise saved');
    },
  });
}

/** Choose a library exercise; those not usable with current equipment are labelled, not hidden. */
export async function pickExerciseDialog(ctx, { title, equipment, onPick }) {
  const list = await ctx.service.listExercises({ activeOnly: true });
  const options = CATEGORIES.flatMap((c) => list.filter((e) => e.category === c).map((e) => ({
    value: e.id,
    label: `${e.name} (${CATEGORY_LABELS[c]})${exerciseIsCompatible(e, equipment) ? '' : ' - needs equipment you do not have'}`,
  })));
  if (!options.length) { toast('No active exercises in the library'); return; }
  openForm({
    title, submitLabel: 'Choose',
    fields: [{ name: 'id', label: 'Exercise', type: 'select', value: options[0].value, options }],
    onSubmit: async (v) => { await onPick(list.find((e) => e.id === v.id)); },
  });
}

export { addDays, btn };
