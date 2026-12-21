# Kendo Dojo Assistant V1: developer notes

Run: `npm start` (http://localhost:8080) and `npm test`. No dependencies; Node 18+ for tests only.

## Layout
- `src/core/` pure logic (no storage, clock or DOM): `engine.js` (recommendations), `equipment.js`, `load.js`, `records.js`, `seed.js`, `dates.js`, `constants.js`, `timer.js` (activity timer), `activity.js` (session progress helpers), `instructions.js` (instruction view model), `progression.js` (per-exercise progression rules).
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

## Adapting to actual training
- `core/gaps.js` compares the main-phase footwork, technique and conditioning time planned over the last two days (plus a partial or skipped plan today) with what was done. A category short by 40% and at least a minute is a gap. Older gaps count half, later training pays them off, rest days are ignored.
- On normal and easy days a gap raises that category's share by up to 50% (ceiling 45%). Total time, intensity and difficulty limits do not change. Missed exercises are not queued; normal rotation chooses.
- Recovery, light and taper days ignore gaps. Conditioning gaps also wait after a demanding dojo session.
- A dojo session done today makes any further home recommendation light. Dojo time counts as 40% footwork, 60% technique.

## Data
Stores: settings, exercises, equipmentOverrides, plannedDojoSessions, trainingPlans, planExercises, trainingSessions, sessionExercises.
Schema additions beyond the brief: `exercises.tags` (warmup/cooldown), `trainingSessions.intensity`, `sessionExercises.intensitySnapshot/order`,
`trainingPlans.variant/mode/equipment/skipReason/startedAt`, `plannedDojoSessions.completedSessionId/rescheduledToId/rescheduledFromId`, `settings.seededAt`.
Migrations: `settings.schemaVersion` (currently 4); append to `MIGRATIONS` and bump `CURRENT_SCHEMA_VERSION`. IndexedDB structure version is separate (`DB_VERSION`).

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

## Exercise library and progression
**Library.** 64 built-in exercises (kendo footwork and suburi drills, shadow kirikaeshi, conditioning for legs, core, balance, speed and endurance, mobility and recovery). Each has duration, optional repetitions, difficulty, intensity, one equipment requirement (bodyweight, shinai or basic fitness equipment) and structured instructions. Empty-hand versions exist for the main shinai drills, so a travelling or bodyweight-only plan keeps both footwork and technique. Migration 3 adds the new built-ins to installs that were seeded earlier; it matches by id and never changes an exercise that already exists (only a missing level hint is filled in).

**Levels.** Every exercise has its own level, -2 to +5 (0 is the library's starting target), stored on the exercise (`progressionLevel`, `easyStreak`, `lastIncreaseDate`). Each level is worth 10% on one lever, `progressionKind`: `reps` (more repetitions in the same time slot, the default when the exercise has a rep target), `duration` (a longer slot, otherwise) or `none`. The engine reads the exercise through `effectiveExercise`, so selection, scaling and the time budget are unchanged: with every level at 0 the output is the same as before. From level 3 the exercise counts as one difficulty step harder, from level 4 one intensity step harder (capped at 3), so the existing intensity and fatigue rules see the real demand, and the session record stores that intensity.

**Rating.** After finishing an exercise in a running session (completed or partly done, not skipped) the person may tap Too easy / Suitable / Too hard. The rating is kept on the plan item (so Reopen clears it) and applied once, when the session is finished (`finishHomeSession`), in session order:
- Too easy, done in full, twice in a row: level +1. Partial + too easy says nothing.
- Suitable: no change; the "too easy" count starts again.
- Too hard: level -1 straight away (not below -2), count reset.
- At most one demanding exercise (intensity 2 or 3) goes up per session, and none within 3 days of the last demanding increase; the rating is kept and it goes up at the next "Too easy". Light exercises are not limited.
- Warm-up, cool-down and recovery exercises (recovery category or a warmup/cooldown tag) never progress, whatever `progressionKind` says; no rating is offered and any stored one is ignored.
- Light, taper and recovery days use the starting targets, never a raised level (a lowered level still applies).
The Exercises tab shows the level and what it means in plain words, with Reset level; custom exercises can choose how they progress. Optional `progressionCues` give a hint per level (the "complexity" lever).

**Training load.** Added to the existing modes: conditioning is limited to light intensity the day before a demanding dojo session (taper) and on the day after a demanding dojo session that was actually done (45 min hard, or equivalent load). Light and recovery modes already did this. Equipment defaults and temporary overrides are untouched.

## Tests, build, offline
`npm test` (Node built-in runner, no dependencies). `timer.test.js`, `activity.test.js` and `instructions.test.js` cover the timer, the session flow, instructions, migration and compatibility; `progression.test.js` (rules), `progression-flow.test.js` (ratings through sessions, migration 3) and `library.test.js` (library content, equipment, warm-up exclusion, dojo-aware conditioning, level scaling in the engine) cover progression. There is no linter configured; syntax is checked with `node --check`. The DOM views have no automated tests; they were smoke-tested with jsdom outside the repo. `sw.js` `CACHE` is `kendo-assistant-v5`; new files are in `ASSETS`.

Known limitations: no wake lock, so a locked screen can suspend the page (the time is still correct on return, but the beep/vibration may not fire until you return); vibration is unsupported on iOS Safari; if the app is closed, the alert happens on next open.

Progression limitations: levels do not decay when an exercise is not done for a long time (rate it Too hard or use Reset level); ratings can only be given while the session is running; the 10% steps are rounded by the engine (reps to whole numbers, time to 15 s), so a level on a short exercise can look like a small jump.
