# Kendo Dojo Assistant V1: developer notes

Run: `npm start` (http://localhost:8080) and `npm test`. No dependencies; Node 18+ for tests only.

## Layout
- `src/core/` pure logic (no storage, clock or DOM): `engine.js` (recommendations), `equipment.js`, `load.js`, `records.js`, `seed.js`, `dates.js`, `constants.js`.
- `src/data/` persistence: `backends.js` (IndexedDB + in-memory), `migrations.js`, `repository.js`, `validate.js`, `service.js` (domain operations).
- `src/ui/` vanilla DOM views: Today, Exercises, History, Settings.
- `sw.js` offline cache. Bump `CACHE` and keep `ASSETS` in sync (a test checks this).

## How the engine decides
Fatigue = decayed sum of actual session load (minutes x intensity weight, 0.6 per day back, 7 days). Mode, highest priority first:
recovery (fatigue >= 80) > light (planned dojo today) > taper (demanding dojo tomorrow) > easy (fatigue >= 40) > normal.
Fewer than 3 sessions in 28 days adds the beginner filter (difficulty 1 only). Only `status: planned` dojo sessions count as plans;
completed ones are represented solely by their actual session, so nothing is double counted. Variety comes from a hash of exercise id
plus the absolute day number plus `variant` (Regenerate); no weekday is ever used.

## Data
Stores: settings, exercises, equipmentOverrides, plannedDojoSessions, trainingPlans, planExercises, trainingSessions, sessionExercises.
Schema additions beyond the brief: `exercises.tags` (warmup/cooldown), `trainingSessions.intensity`, `sessionExercises.intensitySnapshot/order`,
`trainingPlans.variant/mode/equipment/skipReason/startedAt`, `plannedDojoSessions.completedSessionId/rescheduledToId/rescheduledFromId`, `settings.seededAt`.
Migrations: `settings.schemaVersion` (currently 1); append to `MIGRATIONS` and bump `CURRENT_SCHEMA_VERSION`. IndexedDB structure version is separate (`DB_VERSION`).
