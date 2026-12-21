import { CATEGORIES, CATEGORY_LABELS, DIFFICULTY_LABELS, EQUIPMENT_LABELS, INTENSITY_LABELS } from '../core/constants.js';
import { PROGRESSION_KIND_LABELS, canProgress, currentCue, describeProgression, levelOf, progressionKind } from '../core/progression.js';
import { btn, chip, h, toast } from './dom.js';
import { exerciseForm } from './dialogs.js';
import { instructionsView } from './instructions.js';
import { fmtDuration } from './format.js';

export async function libraryView(ctx) {
  const { state, service } = ctx;
  const all = await service.listExercises();
  const shown = all.filter((e) => (state.libFilter === 'all' || e.category === state.libFilter) && (state.showInactive || e.isActive));

  const filters = ['all', ...CATEGORIES].map((c) => h('button', {
    type: 'button', class: `tab-chip${state.libFilter === c ? ' on' : ''}`, 'aria-pressed': state.libFilter === c,
    onclick: () => { state.libFilter = c; ctx.refresh(); },
  }, c === 'all' ? 'All' : CATEGORY_LABELS[c]));

  return h('div', { class: 'view' },
    h('header', { class: 'page-head split' }, h('h1', null, 'Exercise library'), btn('Add exercise', () => exerciseForm(ctx), { primary: true })),
    h('div', { class: 'chips filters' }, filters),
    h('label', { class: 'check inline' },
      h('input', { type: 'checkbox', checked: state.showInactive, onchange: (ev) => { state.showInactive = ev.target.checked; ctx.refresh(); } }),
      ` Show disabled exercises (${all.filter((e) => !e.isActive).length})`),
    shown.length ? shown.map((e) => card(ctx, e)) : h('p', { class: 'muted' }, 'Nothing here yet.'));
}

function card(ctx, e) {
  return h('article', { class: `card ex${e.isActive ? '' : ' disabled'}` },
    h('div', { class: 'item-head' }, h('h3', null, e.name), h('span', { class: 'target' }, `${e.repsOnly && e.defaultRepetitions ? '' : fmtDuration(e.defaultDurationSeconds)}${e.defaultRepetitions ? `${e.repsOnly ? '' : ' · '}${e.defaultRepetitions} reps` : ''}`)),
    h('div', { class: 'chips small' },
      chip(CATEGORY_LABELS[e.category]), e.tags.includes('warmup') && chip('Warm-up'), e.tags.includes('cooldown') && chip('Cool-down'), chip(`${INTENSITY_LABELS[e.intensity]} intensity`), chip(DIFFICULTY_LABELS[e.difficulty]),
      canProgress(e) && chip(`Progresses by ${PROGRESSION_KIND_LABELS[progressionKind(e)].toLowerCase()}`),
      e.equipment.map((q) => chip(EQUIPMENT_LABELS[q], 'eq')), e.isCustom && chip('Custom', 'custom'), !e.isActive && chip('Disabled', 'off')),
    h('p', { class: 'fineprint' }, describeProgression(e)),
    canProgress(e) && currentCue(e) && h('p', { class: 'fineprint' }, `Your level: ${currentCue(e)}`),
    h('details', null,
      h('summary', null, 'Instructions and safety'),
      instructionsView(e)),
    h('div', { class: 'row btns' },
      btn('Edit', () => exerciseForm(ctx, e)),
      canProgress(e) && (levelOf(e) !== 0 || e.easyStreak > 0) && btn('Reset level', async () => {
        if (!confirm(`Reset ${e.name} to its starting target?`)) return;
        await ctx.service.resetProgression(e.id);
        toast('Back to the starting target');
        await ctx.refresh();
      }),
      btn(e.isActive ? 'Disable' : 'Enable', async () => { await ctx.service.setExerciseActive(e.id, !e.isActive); await ctx.refresh(); })));
}
