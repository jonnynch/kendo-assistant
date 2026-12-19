// Minimal DOM helpers. No framework.

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  const deferred = [];
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'value' || k === 'checked' || k === 'selected') deferred.push([k, v]); // after children (select options)
    else if (k === 'disabled' || k === 'required' || k === 'open' || k === 'hidden') el[k] = !!v;
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  const add = (kid) => {
    if (kid === null || kid === undefined || kid === false) return;
    if (Array.isArray(kid)) kid.forEach(add);
    else el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  };
  kids.forEach(add);
  for (const [k, v] of deferred) el[k] = v;
  return el;
}

let toastTimer;
export function toast(message) {
  const t = document.getElementById('toast');
  if (!t) return;
  t.textContent = message;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

/** Wraps an event handler so failures show a toast instead of failing silently. */
export const act = (fn) => async (ev) => {
  try { await fn(ev); } catch (err) { console.error(err); toast(err && err.message ? err.message : 'Something went wrong'); }
};

export function btn(label, onclick, { primary = false, danger = false, disabled = false, small = true, title } = {}) {
  return h('button', {
    type: 'button', class: `btn${primary ? ' primary' : ''}${danger ? ' danger' : ''}${small ? '' : ' big'}`, disabled, title, onclick: act(onclick),
  }, label);
}

export const chip = (text, cls = '') => h('span', { class: `chip ${cls}`.trim() }, text);
