import { EQUIPMENT, EQUIPMENT_LABELS } from '../core/constants.js';
import { MAX_MINUTES, MIN_MINUTES } from '../core/engine.js';
import { btn, chip, h, toast } from './dom.js';
import { travelDialog } from './dialogs.js';
import { fmtDateShort } from './format.js';

export async function settingsView(ctx) {
  const { service } = ctx;
  const [settings, overrides] = await Promise.all([service.getSettings(), service.listOverrides()]);

  const boxes = EQUIPMENT.map((e) => ({
    e, el: h('input', { type: 'checkbox', checked: settings.defaultEquipment.includes(e), disabled: e === 'bodyweight' }),
  }));
  const minutes = h('input', { type: 'number', min: MIN_MINUTES, max: MAX_MINUTES, step: 1, value: settings.defaultAvailableMinutes ?? '', placeholder: '20' });

  const save = async () => {
    const m = minutes.value === '' ? null : Math.round(Number(minutes.value));
    if (m !== null && !(m >= MIN_MINUTES && m <= MAX_MINUTES)) { toast(`Minutes must be between ${MIN_MINUTES} and ${MAX_MINUTES}`); return; }
    await service.updateSettings({ defaultEquipment: boxes.filter((b) => b.el.checked).map((b) => b.e), defaultAvailableMinutes: m });
    toast('Settings saved');
    await ctx.refresh();
  };

  return h('div', { class: 'view' },
    h('header', { class: 'page-head' }, h('h1', null, 'Settings')),
    h('section', { class: 'card' },
      h('h2', null, 'Normal equipment'),
      h('p', { class: 'muted' }, 'Used whenever no temporary setting applies. Bodyweight is always available.'),
      h('div', { class: 'checks' }, boxes.map((b) => h('label', { class: 'check' }, b.el, ` ${EQUIPMENT_LABELS[b.e]}`))),
      h('div', { class: 'field' }, h('label', null, 'Default available time (minutes, optional)', minutes)),
      btn('Save', save, { primary: true })),
    h('section', { class: 'card' },
      h('div', { class: 'section-head' }, h('h2', null, 'Temporary equipment'), btn('Add period', () => travelDialog(ctx))),
      h('p', { class: 'muted' }, 'For travel or any time your equipment differs. These never change your normal equipment.'),
      overrides.length ? overrides.map((o) => h('article', { class: 'dojo' },
        h('div', { class: 'dojo-top' }, h('strong', null, `${fmtDateShort(o.startDate)} to ${o.endDate ? fmtDateShort(o.endDate) : 'open-ended'}`)),
        h('div', { class: 'chips small' }, o.availableEquipment.map((e) => chip(EQUIPMENT_LABELS[e]))),
        o.notes && h('p', { class: 'muted' }, o.notes),
        h('div', { class: 'row btns' },
          btn('Edit', () => travelDialog(ctx, o)),
          btn('Remove', async () => { if (confirm('Remove this temporary equipment period?')) { await service.removeOverride(o.id); await ctx.refresh(); } }, { danger: true }))))
        : h('p', { class: 'muted' }, 'None.')),
    h('section', { class: 'card' },
      h('h2', null, 'About'),
      h('p', { class: 'muted' }, `Data is stored on this device only (schema v${settings.schemaVersion}). Reminders and backup are planned for a later version.`),
      service.warnings.length > 0 && h('p', { class: 'safety' }, `${service.warnings.length} stored record(s) could not be read and were skipped.`)));
}
