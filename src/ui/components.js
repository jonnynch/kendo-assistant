import { DOJO_TYPE_LABELS, INTENSITY_LABELS } from '../core/constants.js';
import { btn, chip, h, toast } from './dom.js';
import { completeDojoDialog, dojoForm, rescheduleDialog } from './dialogs.js';
import { relativeDay } from './format.js';

export function dojoCard(ctx, p) {
  const today = ctx.state.date;
  const overdue = p.date < today;
  return h('article', { class: `dojo${overdue ? ' overdue' : ''}` },
    h('div', { class: 'dojo-top' },
      h('strong', null, relativeDay(p.date, today) + (p.startTime ? ` at ${p.startTime}` : '')),
      chip(DOJO_TYPE_LABELS[p.sessionType] || p.sessionType)),
    h('p', { class: 'muted' }, `${p.expectedDurationMinutes} min, ${INTENSITY_LABELS[p.expectedIntensity].toLowerCase()} intensity${overdue ? '. This date has passed: mark it completed or cancel it.' : ''}`),
    p.notes && h('p', null, p.notes),
    h('div', { class: 'row btns' },
      btn('Completed', () => completeDojoDialog(ctx, p), { primary: overdue || p.date === today }),
      btn('Edit', () => dojoForm(ctx, p)),
      btn('Reschedule', () => rescheduleDialog(ctx, p)),
      btn('Cancel', async () => {
        if (!confirm('Cancel this planned session?')) return;
        await ctx.service.cancelDojo(p.id);
        toast('Session cancelled');
        await ctx.refresh();
      }, { danger: true })));
}
