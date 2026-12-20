// Schema-driven record normalisation. A record that fails validation is reported, never thrown
// on read, so one corrupt row cannot break the app.

import {
  CATEGORIES, DEFAULT_EQUIPMENT, DOJO_TYPES, EQUIPMENT, ITEM_STATUSES, PHASES,
  PLAN_STATUSES, PLANNED_STATUSES, SESSION_STATUSES, SESSION_TYPES,
} from '../core/constants.js';
import { isISODate } from '../core/dates.js';
import { EASY_RATINGS_TO_INCREASE, FEEDBACK, MAX_LEVEL, MIN_LEVEL, PROGRESSION_KINDS } from '../core/progression.js';

export class ValidationError extends Error {
  constructor(message) { super(message); this.name = 'ValidationError'; }
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const check = {
  id: (v) => typeof v === 'string' && v.length > 0,
  string: (v) => typeof v === 'string',
  number: isNum,
  int: (v) => Number.isInteger(v),
  bool: (v) => typeof v === 'boolean',
  date: isISODate,
  time: (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v),
  array: Array.isArray,
  object: (v) => v !== null && typeof v === 'object' && !Array.isArray(v),
};

// field: [kind, options]  options: required, def, nullable, enum, min, max, of (array element enum), strings (array of non-empty trimmed strings)
const SPECS = {
  settings: {
    id: ['id', { required: true }],
    schemaVersion: ['int', { def: 0, min: 0 }],
    defaultEquipment: ['array', { def: () => [...DEFAULT_EQUIPMENT], of: EQUIPMENT }],
    defaultAvailableMinutes: ['number', { nullable: true, min: 1, max: 600 }],
    reminders: ['object', { nullable: true }],
    seededAt: ['string', { nullable: true }],
  },
  exercises: {
    id: ['id', { required: true }],
    name: ['string', { required: true, nonEmpty: true }],
    category: ['string', { required: true, enum: CATEGORIES }],
    description: ['string', { def: '' }],
    instructions: ['string', { def: '' }],
    defaultDurationSeconds: ['number', { def: 120, min: 5, max: 7200 }],
    defaultRepetitions: ['number', { nullable: true, min: 1, max: 10000 }],
    difficulty: ['int', { def: 1, min: 1, max: 3 }],
    intensity: ['int', { def: 2, min: 1, max: 3 }],
    equipment: ['array', { def: () => ['bodyweight'], of: EQUIPMENT }],
    videoUrl: ['string', { nullable: true }],
    safetyNotes: ['string', { def: '' }],
    purpose: ['string', { def: '' }],
    startingPosition: ['string', { def: '' }],
    steps: ['array', { def: () => [], strings: true }],
    keyPoints: ['array', { def: () => [], strings: true }],
    commonMistakes: ['array', { def: () => [], strings: true }],
    repsOnly: ['bool', { def: false }],
    progressionKind: ['string', { nullable: true, enum: PROGRESSION_KINDS }], // null = chosen automatically (see core/progression.js)
    progressionCues: ['array', { def: () => [], strings: true }],          // optional hint per level: cue 0 is shown at level 1
    progressionLevel: ['int', { def: 0, min: MIN_LEVEL, max: MAX_LEVEL }],
    easyStreak: ['int', { def: 0, min: 0, max: EASY_RATINGS_TO_INCREASE }],
    lastIncreaseDate: ['date', { nullable: true }],
    tags: ['array', { def: () => [] }],
    isCustom: ['bool', { def: false }],
    isActive: ['bool', { def: true }],
  },
  equipmentOverrides: {
    id: ['id', { required: true }],
    startDate: ['date', { required: true }],
    endDate: ['date', { nullable: true }],
    availableEquipment: ['array', { required: true, of: EQUIPMENT }],
    notes: ['string', { def: '' }],
  },
  plannedDojoSessions: {
    id: ['id', { required: true }],
    date: ['date', { required: true }],
    startTime: ['time', { nullable: true }],
    expectedDurationMinutes: ['number', { def: 60, min: 1, max: 600 }],
    sessionType: ['string', { def: 'keiko', enum: DOJO_TYPES }],
    expectedIntensity: ['int', { def: 2, min: 1, max: 3 }],
    status: ['string', { def: 'planned', enum: PLANNED_STATUSES }],
    notes: ['string', { def: '' }],
    completedSessionId: ['string', { nullable: true }],
    rescheduledToId: ['string', { nullable: true }],
    rescheduledFromId: ['string', { nullable: true }],
  },
  trainingPlans: {
    id: ['id', { required: true }],
    date: ['date', { required: true }],
    availableMinutes: ['number', { def: 20, min: 0, max: 600 }],
    objective: ['string', { def: '' }],
    estimatedDurationSeconds: ['number', { def: 0, min: 0 }],
    status: ['string', { def: 'recommended', enum: PLAN_STATUSES }],
    recommendationReason: ['string', { def: '' }],
    variant: ['int', { def: 0, min: 0 }],
    mode: ['string', { nullable: true }],
    equipment: ['array', { def: () => [], of: EQUIPMENT }],
    skipReason: ['string', { nullable: true }],
    startedAt: ['string', { nullable: true }],
  },
  planExercises: {
    id: ['id', { required: true }],
    planId: ['id', { required: true }],
    exerciseId: ['id', { required: true }],
    order: ['int', { def: 0, min: 0 }],
    phase: ['string', { def: 'main', enum: PHASES }],
    targetDurationSeconds: ['number', { def: 120, min: 5, max: 14400 }],
    targetRepetitions: ['number', { nullable: true, min: 1, max: 100000 }],
    intensity: ['int', { nullable: true, min: 1, max: 3 }], // prescribed intensity when the plan was built; null on older plans
    notes: ['string', { def: '' }],
    progress: ['object', { nullable: true }], // { status, actualDurationSeconds, actualRepetitions } once the activity is finished
    timer: ['object', { nullable: true }],    // see core/timer.js; null = stopped
  },
  trainingSessions: {
    id: ['id', { required: true }],
    date: ['date', { required: true }],
    sessionType: ['string', { required: true, enum: SESSION_TYPES }],
    planId: ['string', { nullable: true }],
    plannedDojoSessionId: ['string', { nullable: true }],
    actualDurationSeconds: ['number', { def: 0, min: 0, max: 86400 }],
    status: ['string', { def: 'completed', enum: SESSION_STATUSES }],
    intensity: ['int', { def: 2, min: 1, max: 3 }],
    notes: ['string', { def: '' }],
    startedAt: ['string', { nullable: true }],
    completedAt: ['string', { nullable: true }],
  },
  sessionExercises: {
    id: ['id', { required: true }],
    sessionId: ['id', { required: true }],
    exerciseId: ['string', { nullable: true }],
    exerciseNameSnapshot: ['string', { required: true, nonEmpty: true }],
    categorySnapshot: ['string', { def: 'conditioning', enum: CATEGORIES }],
    intensitySnapshot: ['int', { def: 2, min: 1, max: 3 }],
    order: ['int', { def: 0, min: 0 }],
    actualDurationSeconds: ['number', { def: 0, min: 0 }],
    actualRepetitions: ['number', { nullable: true, min: 0 }],
    feedback: ['string', { nullable: true, enum: FEEDBACK }],
    status: ['string', { required: true, enum: ITEM_STATUSES }],
    notes: ['string', { def: '' }],
  },
};

const POST = {
  equipmentOverrides: (r) => (r.endDate && r.endDate < r.startDate ? 'endDate is before startDate' : null),
};

function fieldName(store, key) { return `${store}.${key}`; }

/** @returns {{value: object}|{error: string}} */
export function normalizeRecord(store, record) {
  const spec = SPECS[store];
  if (!spec) return { error: `unknown store ${store}` };
  if (!check.object(record)) return { error: `${store}: not an object` };
  const out = { ...record }; // keep unknown fields for forward compatibility
  for (const [key, [kind, o = {}]] of Object.entries(spec)) {
    let v = record[key];
    if (v === undefined || v === null) {
      if (o.required) return { error: `${fieldName(store, key)} is required` };
      if (o.nullable) { out[key] = null; continue; }
      if ('def' in o) out[key] = typeof o.def === 'function' ? o.def() : o.def;
      continue;
    }
    if (!check[kind](v)) return { error: `${fieldName(store, key)} has an invalid value` };
    if (o.nonEmpty && v.trim() === '') return { error: `${fieldName(store, key)} must not be empty` };
    if (o.enum && !o.enum.includes(v)) return { error: `${fieldName(store, key)} must be one of ${o.enum.join(', ')}` };
    if (kind === 'number' || kind === 'int') {
      if (o.min != null && v < o.min) return { error: `${fieldName(store, key)} must be at least ${o.min}` };
      if (o.max != null && v > o.max) return { error: `${fieldName(store, key)} must be at most ${o.max}` };
    }
    if (o.of) { v = v.filter((x) => o.of.includes(x)); out[key] = v; }
    if (o.strings) out[key] = v.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim());
  }
  const post = POST[store] && POST[store](out);
  if (post) return { error: `${store}: ${post}` };
  return { value: out };
}
