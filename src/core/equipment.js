import { EQUIPMENT } from './constants.js';

/** Bodyweight is always available; unknown values are dropped; order is stable. */
export function normalizeEquipment(list) {
  const set = new Set((Array.isArray(list) ? list : []).filter((e) => EQUIPMENT.includes(e)));
  set.add('bodyweight');
  return EQUIPMENT.filter((e) => set.has(e));
}

export function overrideCoversDate(o, date) {
  return o.startDate <= date && (!o.endDate || date <= o.endDate);
}

/**
 * If stored overrides ever overlap (e.g. imported data), resolve deterministically:
 * the latest startDate wins, then latest createdAt, then highest id.
 */
export function findActiveOverride(overrides, date) {
  const matches = (overrides || []).filter((o) => overrideCoversDate(o, date));
  if (!matches.length) return null;
  matches.sort(
    (a, b) =>
      b.startDate.localeCompare(a.startDate) ||
      String(b.createdAt || '').localeCompare(String(a.createdAt || '')) ||
      String(b.id).localeCompare(String(a.id)),
  );
  return matches[0];
}

/** The equipment the recommendation engine uses on `date`. Never mutates defaults. */
export function getEffectiveEquipment(date, defaultEquipment, overrides = []) {
  const override = findActiveOverride(overrides, date);
  return {
    equipment: normalizeEquipment(override ? override.availableEquipment : defaultEquipment),
    override,
    source: override ? 'override' : 'default',
  };
}

export function overridesOverlap(a, b) {
  const aEnd = a.endDate || '9999-12-31';
  const bEnd = b.endDate || '9999-12-31';
  return a.startDate <= bEnd && b.startDate <= aEnd;
}

export function findOverlap(candidate, existing, ignoreId = null) {
  return (existing || []).find((o) => o.id !== ignoreId && overridesOverlap(candidate, o)) || null;
}

/** An exercise is usable when every non-bodyweight item it needs is available. */
export function exerciseIsCompatible(exercise, available) {
  const needs = Array.isArray(exercise.equipment) ? exercise.equipment : [];
  return needs.every((e) => e === 'bodyweight' || available.includes(e));
}
