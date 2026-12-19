import { DEFAULT_EQUIPMENT } from '../core/constants.js';
import { SEED_EXERCISES } from '../core/seed.js';
import { MIGRATIONS, migrate } from './migrations.js';
import { ValidationError, normalizeRecord } from './validate.js';

const PREFIX = {
  exercises: 'ex', equipmentOverrides: 'ov', plannedDojoSessions: 'pd', trainingPlans: 'tp',
  planExercises: 'pe', trainingSessions: 'ts', sessionExercises: 'se',
};

function defaultNewId(prefix) {
  const uuid = globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${uuid}`;
}

/** Validated, timestamped access to a backend. Reads skip invalid rows; writes reject them. */
export class Repository {
  constructor(backend, { now = () => new Date().toISOString(), newId = defaultNewId, migrations = MIGRATIONS } = {}) {
    this.backend = backend;
    this.now = now;
    this.newId = newId;
    this.migrations = migrations;
    this.warnings = []; // invalid rows skipped on read
  }

  async init() {
    await this.backend.open();
    await migrate(this.backend, { migrations: this.migrations, now: this.now() });
    await this._ensureSettings();
    await this._seed();
    return this;
  }

  async _ensureSettings() {
    const existing = await this.backend.get('settings', 'settings');
    const t = this.now();
    const { value, error } = normalizeRecord('settings', { ...(existing || {}), id: 'settings' });
    if (error) throw new ValidationError(error);
    const next = { ...value, createdAt: existing?.createdAt || t, updatedAt: existing?.updatedAt || t };
    if (!existing || JSON.stringify(existing) !== JSON.stringify(next)) await this.backend.put('settings', next);
  }

  async _seed() {
    const settings = await this.backend.get('settings', 'settings');
    if (settings.seededAt) return;
    const t = this.now();
    const have = new Set((await this.backend.getAll('exercises')).map((r) => r.id));
    const rows = SEED_EXERCISES.filter((e) => !have.has(e.id)).map((e) => ({ ...e, createdAt: t, updatedAt: t }));
    await this.backend.putMany('exercises', rows);
    await this.backend.put('settings', { ...settings, seededAt: t, updatedAt: t });
  }

  async list(store) {
    const rows = await this.backend.getAll(store);
    const out = [];
    for (const r of rows) {
      const { value, error } = normalizeRecord(store, r);
      if (error) this.warnings.push({ store, id: r && r.id, error });
      else out.push(value);
    }
    return out;
  }

  async get(store, id) {
    const raw = await this.backend.get(store, id);
    if (!raw) return null;
    const { value, error } = normalizeRecord(store, raw);
    if (error) { this.warnings.push({ store, id, error }); return null; }
    return value;
  }

  /** Create (no id) or update (id exists: fields are merged). Throws ValidationError on bad data. */
  async save(store, data) {
    const t = this.now();
    const id = data.id || (store === 'settings' ? 'settings' : this.newId(PREFIX[store] || 'rec'));
    const existing = await this.backend.get(store, id);
    const merged = { ...(existing || {}), ...data, id };
    merged.createdAt = existing?.createdAt || data.createdAt || t;
    merged.updatedAt = t;
    const { value, error } = normalizeRecord(store, merged);
    if (error) throw new ValidationError(error);
    await this.backend.put(store, value);
    return value;
  }

  async remove(store, id) {
    await this.backend.delete(store, id);
  }

  async getSettings() {
    return this.get('settings', 'settings');
  }
}

export { DEFAULT_EQUIPMENT };
