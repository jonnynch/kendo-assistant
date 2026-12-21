// Data migrations, tracked by settings.schemaVersion. Migrations only ever add or fix fields;
// they never delete records. To change the schema later, append a migration with the next
// `to` number and bump CURRENT_SCHEMA_VERSION.

import { STORE_NAMES } from '../core/constants.js';
import { SEED_EXERCISES } from '../core/seed.js';

export const CURRENT_SCHEMA_VERSION = 4;

const nameKey = (r) => String(r?.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Built-ins not yet stored, leaving out any the person already added under the same name. */
function missingBuiltIns(existing, now) {
  const ids = new Set(existing.map((r) => r && r.id));
  const names = new Set(existing.map(nameKey));
  return SEED_EXERCISES.filter((e) => !ids.has(e.id) && !names.has(nameKey(e))).map((e) => ({ ...e, createdAt: now, updatedAt: now }));
}

const DEFAULTS = {
  exercises: { isActive: true, isCustom: false, tags: [] },
  trainingSessions: { intensity: 2 },
  plannedDojoSessions: { status: 'planned' },
};

const STRUCTURED_DEFAULTS = { purpose: '', startingPosition: '', steps: [], keyPoints: [], commonMistakes: [], repsOnly: false };

export const MIGRATIONS = [
  {
    to: 1,
    name: 'fill missing timestamps and defaults on records from before schema versioning',
    async run(backend, { now }) {
      for (const store of STORE_NAMES) {
        if (store === 'settings') continue;
        const rows = await backend.getAll(store);
        const changed = [];
        for (const r of rows) {
          if (!r || typeof r !== 'object' || !r.id) continue; // leave unreadable rows untouched
          const next = { ...r };
          next.createdAt = next.createdAt || now;
          next.updatedAt = next.updatedAt || next.createdAt;
          for (const [k, v] of Object.entries(DEFAULTS[store] || {})) if (next[k] === undefined) next[k] = v;
          if (JSON.stringify(next) !== JSON.stringify(r)) changed.push(next);
        }
        if (changed.length) await backend.putMany(store, changed);
      }
    },
  },
  {
    to: 2,
    name: 'structured exercise instructions: add the new fields, and fill them for built-in exercises that lack them',
    async run(backend) {
      const seeds = new Map(SEED_EXERCISES.map((e) => [e.id, e]));
      const empty = (v) => v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length);
      const changed = [];
      for (const r of await backend.getAll('exercises')) {
        if (!r || typeof r !== 'object' || !r.id) continue; // leave unreadable rows untouched
        const next = { ...r };
        const seed = !r.isCustom ? seeds.get(r.id) : null;
        for (const [k, def] of Object.entries(STRUCTURED_DEFAULTS)) {
          if (next[k] === undefined) next[k] = Array.isArray(def) ? [] : def;
          // Only ever fills gaps: free text and anything the user already wrote stay untouched.
          if (seed && empty(next[k]) && !empty(seed[k])) next[k] = Array.isArray(seed[k]) ? [...seed[k]] : seed[k];
        }
        if (JSON.stringify(next) !== JSON.stringify(r)) changed.push(next);
      }
      if (changed.length) await backend.putMany('exercises', changed);
    },
  },
  {
    to: 3,
    name: 'exercise library expansion: add built-in exercises that are missing (progression fields default on read)',
    async run(backend, { now }) {
      // The library is only seeded once, so existing installs get the new built-ins here.
      // Matched by id: nothing that already exists (edited, disabled or not) is touched.
      const existing = await backend.getAll('exercises');
      const rows = missingBuiltIns(existing, now);
      // Built-ins that gained level hints get them only where the person has none of their own.
      const seeds = new Map(SEED_EXERCISES.map((e) => [e.id, e]));
      for (const r of existing) {
        const seed = r && !r.isCustom ? seeds.get(r.id) : null;
        if (seed && seed.progressionCues.length && !(Array.isArray(r.progressionCues) && r.progressionCues.length)) {
          rows.push({ ...r, progressionCues: [...seed.progressionCues] });
        }
      }
      if (rows.length) await backend.putMany('exercises', rows);
    },
  },
  {
    to: 4,
    name: 'add the newer built-in exercises',
    async run(backend, { now }) {
      const rows = missingBuiltIns(await backend.getAll('exercises'), now);
      if (rows.length) await backend.putMany('exercises', rows);
    },
  },
];

/** Runs pending migrations in order, recording progress after each step. Returns the version reached. */
export async function migrate(backend, { migrations = MIGRATIONS, now = new Date().toISOString() } = {}) {
  const settings = await backend.get('settings', 'settings');
  let version = Number.isInteger(settings?.schemaVersion) ? settings.schemaVersion : 0;
  const pending = migrations.filter((m) => m.to > version).sort((a, b) => a.to - b.to);
  for (const m of pending) {
    await m.run(backend, { now });
    version = m.to;
    const current = (await backend.get('settings', 'settings')) || { id: 'settings', createdAt: now };
    await backend.put('settings', { ...current, schemaVersion: version, updatedAt: now });
  }
  return version;
}
