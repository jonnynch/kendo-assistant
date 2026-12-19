// Pure helpers for exercise instructions. New structured fields are optional; older exercises that
// only have free-text `instructions` keep working through the same view model.

import { SEED_EXERCISES } from './seed.js';

const BUILT_IN_TEXT = new Map(SEED_EXERCISES.map((e) => [e.id, e.instructions.trim()]));

const LIST_MARK = /^\s*(?:\d+[.)]|[-*\u2022])\s+/;

/** One entry per non-empty line; leading "1." or "-" markers are removed. */
export function parseLines(text) {
  return String(text || '').split(/\r?\n/).map((l) => l.replace(LIST_MARK, '').trim()).filter(Boolean);
}

export const joinLines = (list) => (Array.isArray(list) ? list.join('\n') : '');

const list = (v) => (Array.isArray(v) ? v.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim()) : []);
const text = (v) => (typeof v === 'string' ? v.trim() : '');

/**
 * What to show for an exercise.
 * - purpose falls back to the old `description`.
 * - Free-text `instructions` is the fallback when there are no steps. When steps exist it is still
 *   shown as notes unless it is the unedited built-in text (which the steps replace), so nothing a
 *   user typed disappears.
 */
export function instructionSections(ex) {
  if (!ex) return null;
  const steps = list(ex.steps);
  const legacy = text(ex.instructions);
  const isBuiltInText = !ex.isCustom && BUILT_IN_TEXT.get(ex.id) === legacy;
  const out = {
    purpose: text(ex.purpose) || text(ex.description),
    startingPosition: text(ex.startingPosition),
    steps,
    keyPoints: list(ex.keyPoints),
    commonMistakes: list(ex.commonMistakes),
    notes: legacy && (!steps.length || !isBuiltInText) ? legacy : '',
    safetyNotes: text(ex.safetyNotes),
    videoUrl: text(ex.videoUrl) || null,
    structured: steps.length > 0,
    // Kendo technique varies by dojo and teacher, so technique pages carry a reminder.
    teacherReminder: ex.category === 'technique' || ex.category === 'footwork',
  };
  out.isEmpty = !(out.purpose || out.startingPosition || steps.length || out.keyPoints.length || out.commonMistakes.length || out.notes || out.safetyNotes || out.videoUrl);
  return out;
}
