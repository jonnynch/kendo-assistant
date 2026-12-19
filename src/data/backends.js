// Storage backends share one tiny async interface:
//   open(), getAll(store), get(store, id), put(store, record), putMany(store, records), delete(store, id)

import { STORE_NAMES } from '../core/constants.js';

export const DB_NAME = 'kendo-assistant';
export const DB_VERSION = 1; // IndexedDB structure version. Data migrations are tracked separately.

const clone = (v) => JSON.parse(JSON.stringify(v));

/** In-memory backend: used by tests and as a fallback when IndexedDB is unavailable. */
export class MemoryBackend {
  constructor() {
    this.stores = new Map(STORE_NAMES.map((n) => [n, new Map()]));
  }
  async open() {}
  async getAll(store) { return [...this._s(store).values()].map(clone); }
  async get(store, id) { const r = this._s(store).get(id); return r ? clone(r) : null; }
  async put(store, record) { this._s(store).set(record.id, clone(record)); }
  async putMany(store, records) { for (const r of records) await this.put(store, r); }
  async delete(store, id) { this._s(store).delete(id); }
  _s(store) {
    const s = this.stores.get(store);
    if (!s) throw new Error(`Unknown store: ${store}`);
    return s;
  }
  /** Serialise to a string; with fromSnapshot this simulates closing and reopening the app. */
  snapshot() {
    return JSON.stringify(Object.fromEntries([...this.stores].map(([n, m]) => [n, [...m.values()]])));
  }
  static fromSnapshot(json) {
    const b = new MemoryBackend();
    const data = JSON.parse(json);
    for (const n of STORE_NAMES) for (const r of data[n] || []) b.stores.get(n).set(r.id, r);
    return b;
  }
}

export class IndexedDbBackend {
  constructor(name = DB_NAME, factory = globalThis.indexedDB) {
    this.name = name;
    this.factory = factory;
    this.db = null;
  }

  open() {
    return new Promise((resolve, reject) => {
      if (!this.factory) { reject(new Error('IndexedDB is not available')); return; }
      const req = this.factory.open(this.name, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const name of STORE_NAMES) {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => { this.db = req.result; resolve(); };
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('Database upgrade blocked by another open tab'));
    });
  }

  _run(store, mode, fn) {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(store, mode);
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
      result = fn(tx.objectStore(store), (v) => { result = v; });
    });
  }

  getAll(store) {
    return new Promise((resolve, reject) => {
      const req = this.db.transaction(store, 'readonly').objectStore(store).getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  get(store, id) {
    return new Promise((resolve, reject) => {
      const req = this.db.transaction(store, 'readonly').objectStore(store).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async put(store, record) { await this._run(store, 'readwrite', (s) => { s.put(record); }); }
  async putMany(store, records) { await this._run(store, 'readwrite', (s) => { for (const r of records) s.put(r); }); }
  async delete(store, id) { await this._run(store, 'readwrite', (s) => { s.delete(id); }); }
}
