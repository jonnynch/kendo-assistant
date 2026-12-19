// Data migrations, tracked by settings.schemaVersion. Migrations only ever add or fix fields;
// they never delete records. To change the schema later, append a migration with the next
// `to` number and bump CURRENT_SCHEMA_VERSION.

import { STORE_NAMES } from '../core/constants.js';

export const CURRENT_SCHEMA_VERSION = 1;

const DEFAULTS = {
  exercises: { isActive: true, isCustom: false, tags: [] },
  trainingSessions: { intensity: 2 },
  plannedDojoSessions: { status: 'planned' },
};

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
