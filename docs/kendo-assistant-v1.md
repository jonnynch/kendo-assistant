# Kendo Dojo Assistant V1: developer notes

Run: `npm start` (http://localhost:8080) and `npm test`. No dependencies; Node 18+ for tests only.

## Layout
- `src/core/` pure logic (no storage, clock or DOM): `engine.js` (recommendations), `equipment.js`, `load.js`, `records.js`, `seed.js`, `dates.js`, `constants.js`, `timer.js` (activity timer), `activity.js` (session progress helpers), `instructions.js` (instruction view model).
- `src/data/` persistence: `backends.js` (IndexedDB + in-memory), `migrations.js`, `repository.js`, `validate.js`, `service.js` (domain operations).
- `src/ui/` vanilla DOM views: Today, Exercises, History, Settings. `activity.js` is the running-session activity card and timer, `instructions.js` renders exercise instructions (shared by Today and Exercises), `alert.js` holds the vibration/beep cues.
- `sw.js` offline cache. Bump `CACHE` and keep `ASSETS` in sync (a test checks this).

## How the engine decides
Fatigue = decayed sum of actual session load (minutes x intensity weight, 0.6 per day back, 7 days). Mode, highest priority first:
recovery (fatigue >= 80) > light (planned dojo today) > taper (demanding dojo tomorrow) > easy (fatigue >= 40) > normal.
Fewer than 3 sessions in 28 days adds the beginner filter (difficulty 1 only). Only `status: planned` dojo sessions count as plans;
completed ones are represented solely by their actual session, so nothing is double counted. Variety comes from a hash of exercise id
plus the absolute day number plus `variant` (Regenerate); no weekday is ever used.

## Keeping today's recommendation current
Every render of Today calls `service.refreshRecommendation(date)`, so a change to planned dojo sessions (added, edited, cancelled, rescheduled, completed), to temporary equipment (added, edited, ended, removed) or to the normal equipment setting is reflected immediately: the UI already re-renders after each of those actions, so no reload is needed.

- It re-runs the existing engine (`buildRecommendation`) with the plan's own minutes and `variant`, then compares the result with the stored plan. Only if they differ is the plan rewritten in place (same plan id). Unchanged inputs, or changes the engine does not use (notes, a session 3+ days away, a future-dated override), write nothing.
- Because the comparison is on the engine's output, anything else the engine reads also refreshes an untouched recommendation: recorded training load (e.g. logging keiko) and the exercise library (e.g. deactivating an exercise the plan uses).
- Only a plan with status `recommended` is ever touched. `customised` (your edits), `started`, `completed`, `partial` and `skipped` plans are returned as they are, and a plan open in Customise is skipped until you save or discard. Regenerating is still your explicit choice for a customised plan.
- It never creates a plan; Today still does that when the date has none. Manual Regenerate and the minutes field are unchanged, and a regenerated variant is kept by later refreshes.

## Data
Stores: settings, exercises, equipmentOverrides, plannedDojoSessions, trainingPlans, planExercises, trainingSessions, sessionExercises.
Schema additions beyond the brief: `exercises.tags` (warmup/cooldown), `trainingSessions.intensity`, `sessionExercises.intensitySnapshot/order`,
`trainingPlans.variant/mode/equipment/skipReason/startedAt`, `plannedDojoSessions.completedSessionId/rescheduledToId/rescheduledFromId`, `settings.seededAt`.
Migrations: `settings.schemaVersion` (currently 2); append to `MIGRATIONS` and bump `CURRENT_SCHEMA_VERSION`. IndexedDB structure version is separate (`DB_VERSION`).

## Running a home session: activity timer
Starting a session opens the first unfinished activity (or the one with a live timer). Each activity shows its instructions (collapsible) above its timer, so the timer stays **stopped** while you read. Pick any other activity from the "All activities" list.

Timer states: **stopped** (never started or reset), **running**, **paused**, **finished** (target reached). `finished` is a display state only: the timer keeps counting overtime, Pause/Resume/Reset still work, and **nothing is completed or advanced automatically**. An activity is recorded only when you press Complete activity (status `completed`), Partly done (`partial`) or Skip activity (`skipped`, available at any time). Reopen undoes any of them.

- **Accuracy:** `core/timer.js` stores `{ status, accumulatedMs, startedAtMs, alertedAtMs }` and derives elapsed time from timestamps (`accumulated + now - startedAt`). The 250 ms UI interval only repaints; on `visibilitychange` the display is recomputed immediately, so a locked screen or throttled tab shows the right time on return. A clock moving backwards never gives negative time; elapsed is capped at 24 h.
- **Persistence:** timer and result live on the plan item (`planExercises.timer` and `planExercises.progress`, both nullable), so a refresh restores the running/paused timer and what was already recorded. No new store, no IndexedDB version change.
- **One timer at a time:** starting a timer pauses any other running timer (across all plans), keeping its time.
- **Target alert:** once per run (`alertedAtMs` is persisted so a reload does not repeat it): visual state change, toast, vibration and a short beep where the browser allows. No notification permission. The beep needs audio unlocked by the Start/Resume tap. If the page was closed when the target passed, the alert fires on return.
- **Recording:** minutes default to the timer's elapsed time, else the target for `completed`; reps default to the target for `completed`. Both can be overridden in the two fields above the buttons. `finishHomeSession` uses stored progress (an explicit `results` entry still wins). Activities never completed or skipped, even with a running timer, are recorded as skipped (the UI asks first). Timers are cleared when the session finishes, is skipped, or goes back to the plan (which also clears recorded activity progress). History and session records keep their existing shape.
- **Rep-only activities:** an exercise with `repsOnly: true` and a repetition target shows the target reps and no timer (the service refuses timer calls). Exercises with both a duration and repetitions show both. `defaultDurationSeconds` is still required: planning and load use it as the estimate.
- Today's overall progress bar counts completed, partial and skipped activities. Recommendation and exercise-selection logic are unchanged.

## Exercise instructions
Exercises gain optional fields: `purpose`, `startingPosition`, `steps[]`, `keyPoints[]`, `commonMistakes[]` (plus the existing `safetyNotes` and `videoUrl`) and `repsOnly`. `core/instructions.js#instructionSections` builds the view model used by Today and Exercises.

- **Legacy fallback:** with no steps, the old free-text `instructions` is shown (with `description` as the purpose). When steps exist, free text is still shown as notes unless it is the unedited built-in text, so user-written text is never hidden. Nothing is deleted.
- **Built-in guidance** is in `GUIDE` in `core/seed.js`: conservative, concise, kendo terms explained at first use. Technique and footwork pages carry a reminder to follow the sensei where teaching differs. Review the wording with your teacher before relying on it; it is a memory aid, not authoritative technique instruction.
- **Migration 2** adds the new fields to every exercise and fills them for built-in exercises (matched by id, not custom) only where empty. Existing free text, user edits and custom exercises are untouched; it is idempotent.
- **Custom exercises:** the add/edit form has Purpose, Starting position, Steps, Key points and Common mistakes (one per line; leading numbers and bullets are stripped) and a "Count repetitions only" option (requires a repetition target).

## Tests, build, offline
`npm test` (Node built-in runner, no dependencies). `timer.test.js`, `activity.test.js` and `instructions.test.js` cover the timer, the session flow, instructions, migration and compatibility. There is no linter configured; syntax is checked with `node --check`. The DOM views have no automated tests; they were smoke-tested with jsdom outside the repo. `sw.js` `CACHE` is `kendo-assistant-v2`; new files are in `ASSETS`.

Known limitations: no wake lock, so a locked screen can suspend the page (the time is still correct on return, but the beep/vibration may not fire until you return); vibration is unsupported on iOS Safari; if the app is closed, the alert happens on next open.
