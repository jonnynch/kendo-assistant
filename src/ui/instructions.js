import { instructionSections } from '../core/instructions.js';
import { h } from './dom.js';

const section = (title, ...kids) => h('section', { class: 'how-sec' }, h('h4', null, title), kids);
const bullets = (items) => h('ul', { class: 'how-list' }, items.map((t) => h('li', null, t)));

/** Step-by-step instructions. Older exercises with only free text render through the same view. */
export function instructionsView(ex) {
  const s = instructionSections(ex);
  if (!s || s.isEmpty) return h('p', { class: 'muted' }, 'No instructions for this exercise yet. Edit it in the Exercises tab to add some.');
  return h('div', { class: 'how' },
    s.purpose && section('Purpose', h('p', null, s.purpose)),
    s.startingPosition && section('Starting position', h('p', null, s.startingPosition)),
    s.steps.length > 0 && section('Steps', h('ol', { class: 'how-steps' }, s.steps.map((t) => h('li', null, t)))),
    s.keyPoints.length > 0 && section('Key points', bullets(s.keyPoints)),
    s.commonMistakes.length > 0 && section('Common mistakes', bullets(s.commonMistakes)),
    s.notes && section(s.structured ? 'Notes' : 'Instructions', h('p', null, s.notes)),
    s.safetyNotes && section('Safety', h('p', { class: 'safety' }, s.safetyNotes)),
    s.teacherReminder && h('p', { class: 'fineprint' }, 'Kendo details vary between dojo and teacher. If your sensei teaches it differently, follow your sensei.'),
    s.videoUrl && h('p', null, h('a', { href: s.videoUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Watch video')));
}
