import { localISODate } from '../core/dates.js';
import { IndexedDbBackend, MemoryBackend } from '../data/backends.js';
import { Repository } from '../data/repository.js';
import { createService } from '../data/service.js';
import { h } from './dom.js';
import { historyView } from './history.js';
import { libraryView } from './library.js';
import { settingsView } from './settings.js';
import { todayView } from './today.js';

const VIEWS = { today: todayView, library: libraryView, history: historyView, settings: settingsView };
const TABS = [['today', 'Today'], ['library', 'Exercises'], ['history', 'History'], ['settings', 'Settings']];

const ctx = {
  service: null,
  state: { tab: 'today', date: localISODate(), edit: null, libFilter: 'all', showInactive: false },
  refresh,
};

let rendering = Promise.resolve();

function refresh() {
  rendering = rendering.then(render, render);
  return rendering;
}

async function render() {
  const root = document.getElementById('view');
  const y = window.scrollY;
  try {
    const el = await VIEWS[ctx.state.tab](ctx);
    root.replaceChildren(el);
  } catch (err) {
    console.error(err);
    root.replaceChildren(h('div', { class: 'view' }, h('section', { class: 'card' }, h('h2', null, 'Something went wrong'), h('p', { class: 'muted' }, err.message || String(err)))));
  }
  window.scrollTo(0, y);
  document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-current', b.dataset.tab === ctx.state.tab ? 'page' : 'false'));
}

function buildTabs() {
  document.getElementById('tabs').replaceChildren(...TABS.map(([id, label]) => h('button', {
    type: 'button', 'data-tab': id,
    onclick: () => { ctx.state.tab = id; ctx.state.edit = null; refresh().then(() => window.scrollTo(0, 0)); },
  }, label)));
}

async function openBackend() {
  try {
    const repo = new Repository(new IndexedDbBackend());
    await repo.init();
    return { repo, persistent: true };
  } catch (err) {
    console.warn('IndexedDB unavailable, using memory only', err);
    const repo = new Repository(new MemoryBackend());
    await repo.init();
    return { repo, persistent: false };
  }
}

async function main() {
  buildTabs();
  const { repo, persistent } = await openBackend();
  ctx.service = createService(repo);
  if (!persistent) document.getElementById('banner').textContent = 'Storage is unavailable in this browser mode, so nothing you enter will be kept.';
  await refresh();

  // Roll over to the new day if the app stays open overnight.
  document.addEventListener('visibilitychange', () => {
    const today = localISODate();
    if (document.visibilityState === 'visible' && today !== ctx.state.date) {
      ctx.state.date = today;
      ctx.state.edit = null;
      refresh();
    }
  });

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('Service worker not registered', e));
}

main();
