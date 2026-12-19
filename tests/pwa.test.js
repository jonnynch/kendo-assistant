import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('service worker precaches every shipped app file', () => {
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  const listed = [...sw.matchAll(/'([^']+\.(?:js|css|html|webmanifest|png|svg))'/g)].map((m) => m[1]);
  const walk = (dir, base = '') => readdirSync(new URL(dir, import.meta.url), { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? walk(`${dir}${d.name}/`, `${base}${d.name}/`) : [`${base}${d.name}`]);
  const shipped = [...walk('../src/').map((f) => `src/${f}`), 'css/styles.css', 'index.html', 'manifest.webmanifest', ...walk('../icons/').map((f) => `icons/${f}`)];
  for (const f of shipped) assert.ok(listed.includes(f), `${f} missing from sw.js ASSETS`);
  for (const f of listed.filter((f) => !f.startsWith('http'))) assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), `sw.js lists missing file ${f}`);
});
