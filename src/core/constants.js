// Shared constants. Pure data, no side effects.

export const EQUIPMENT = ['bodyweight', 'shinai', 'fitness'];
export const EQUIPMENT_LABELS = {
  bodyweight: 'Bodyweight',
  shinai: 'Shinai',
  fitness: 'Basic fitness equipment',
};
export const DEFAULT_EQUIPMENT = [...EQUIPMENT];

export const CATEGORIES = ['footwork', 'technique', 'conditioning', 'recovery'];
export const CATEGORY_LABELS = {
  footwork: 'Footwork',
  technique: 'Kendo technique',
  conditioning: 'Conditioning',
  recovery: 'Recovery',
};

export const INTENSITY_LABELS = { 1: 'Light', 2: 'Moderate', 3: 'Hard' };
export const DIFFICULTY_LABELS = { 1: 'Beginner', 2: 'Intermediate', 3: 'Advanced' };
// Relative training load per minute at each intensity level.
export const INTENSITY_WEIGHT = { 1: 0.5, 2: 1, 3: 1.6 };

export const DOJO_TYPES = ['keiko', 'kihon', 'jigeiko', 'grading'];
export const DOJO_TYPE_LABELS = {
  keiko: 'Regular keiko',
  kihon: 'Kihon',
  jigeiko: 'Jigeiko',
  grading: 'Grading practice',
};

export const PLANNED_STATUSES = ['planned', 'completed', 'cancelled', 'rescheduled'];
export const PLAN_STATUSES = ['recommended', 'customised', 'started', 'completed', 'partial', 'skipped'];
export const SESSION_TYPES = ['home', 'dojo'];
export const SESSION_STATUSES = ['completed', 'partial'];
export const ITEM_STATUSES = ['completed', 'partial', 'skipped'];
export const PHASES = ['warmup', 'main', 'cooldown'];
export const PHASE_LABELS = { warmup: 'Warm-up', main: 'Main', cooldown: 'Cool-down' };

export const STORE_NAMES = [
  'settings',
  'exercises',
  'equipmentOverrides',
  'plannedDojoSessions',
  'trainingPlans',
  'planExercises',
  'trainingSessions',
  'sessionExercises',
];
