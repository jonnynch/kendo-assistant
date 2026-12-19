import { CATEGORIES, CATEGORY_LABELS, DIFFICULTY_LABELS, EQUIPMENT_LABELS, INTENSITY_LABELS } from '../core/constants.js';
import { btn, chip, h } from './dom.js';
import { exerciseForm } from './dialogs.js';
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
    h('div', { class: 'item-head' }, h('h3', null, e.name), h('span', { class: 'target' }, `${fmtDuration(e.defaultDurationSeconds)}${e.defaultRepetitions ? ` · ${e.defaultRepetitions} reps` : ''}`)),
    h('div', { class: 'chips small' },
      chip(CATEGORY_LABELS[e.category]), chip(`${INTENSITY_LABELS[e.intensity]} intensity`), chip(DIFFICULTY_LABELS[e.difficulty]),
      e.equipment.map((q) => chip(EQUIPMENT_LABELS[q], 'eq')), e.isCustom && chip('Custom', 'custom'), !e.isActive && chip('Disabled', 'off')),
    h('details', null,
      h('summary', null, 'Instructions and safety'),
      e.description && h('p', null, e.description),
      h('p', null, e.instructions),
      e.safetyNotes && h('p', { class: 'safety' }, `Safety: ${e.safetyNotes}`),
      e.videoUrl && h('p', null, h('a', { href: e.videoUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Watch video'))),
    h('div', { class: 'row btns' },
      btn('Edit', () => exerciseForm(ctx, e)),
      btn(e.isActive ? 'Disable' : 'Enable', async () => { await ctx.service.setExerciseActive(e.id, !e.isActive); await ctx.refresh(); })));
}
