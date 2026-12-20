import { DOJO_TYPE_LABELS, INTENSITY_LABELS } from '../core/constants.js';
import { FEEDBACK_LABELS } from '../core/progression.js';
import { btn, chip, h } from './dom.js';
import { dojoCard } from './components.js';
import { dojoForm, keikoDialog } from './dialogs.js';
import { addDays, fmtDateShort, fmtDuration } from './format.js';

export async function historyView(ctx) {
  const { service, state } = ctx;
  const [dojo, history, week] = await Promise.all([
    service.upcomingDojo(state.date), service.listHistory({ limit: 100 }), service.getStats({ from: addDays(state.date, -6), to: state.date }),
  ]);
  const planned = [...dojo.overdue, ...dojo.upcoming];

  return h('div', { class: 'view' },
    h('header', { class: 'page-head' }, h('h1', null, 'Training history')),
    h('section', { class: 'card' },
      h('div', { class: 'section-head' }, h('h2', null, 'Planned dojo sessions'), btn('Plan session', () => dojoForm(ctx))),
      h('p', { class: 'muted' }, 'Plans are not training. They become history only when you mark them completed.'),
      planned.length ? planned.map((p) => dojoCard(ctx, p)) : h('p', { class: 'muted' }, 'Nothing planned.')),
    h('section', { class: 'card' },
      h('div', { class: 'section-head' }, h('h2', null, 'Actual training'), btn('Record keiko', () => keikoDialog(ctx))),
      h('p', { class: 'muted' }, week.count
        ? `Last 7 days: ${week.count} session${week.count === 1 ? '' : 's'}, ${fmtDuration(week.totalSeconds)} (${week.home.count} home, ${week.dojo.count} dojo).`
        : 'No training recorded in the last 7 days.'),
      history.length ? history.map(sessionCard) : h('p', { class: 'muted' }, 'Completed and partial sessions will appear here.')));
}

function sessionCard(s) {
  const home = s.sessionType === 'home';
  return h('article', { class: 'session' },
    h('div', { class: 'dojo-top' },
      h('strong', null, fmtDateShort(s.date)),
      h('div', { class: 'chips small' }, chip(home ? 'Home' : 'Dojo'), s.status === 'partial' && chip('Partial', 'off'))),
    h('p', { class: 'muted' }, `${fmtDuration(s.actualDurationSeconds)}, ${INTENSITY_LABELS[s.intensity].toLowerCase()} intensity`),
    s.notes && h('p', null, s.notes),
    s.exercises.length > 0 && h('details', null,
      h('summary', null, `${s.exercises.filter((e) => e.status !== 'skipped').length} of ${s.exercises.length} exercises done`),
      h('ul', { class: 'plain' }, s.exercises.map((e) => h('li', { class: e.status === 'skipped' ? 'skipped' : '' },
        `${e.exerciseNameSnapshot}: ${e.status === 'skipped' ? 'skipped' : `${fmtDuration(e.actualDurationSeconds)}${e.actualRepetitions ? `, ${e.actualRepetitions} reps` : ''}${e.status === 'partial' ? ' (partial)' : ''}${e.feedback ? `, ${FEEDBACK_LABELS[e.feedback].toLowerCase()}` : ''}`}`)))));
}
export { DOJO_TYPE_LABELS };
