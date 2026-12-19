// Copies only the files the app needs into dist/ for static hosting (Cloudflare Pages).
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = `${root}dist`;
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const p of ['index.html', 'manifest.webmanifest', 'sw.js', '_headers', 'css', 'icons', 'src']) {
  cpSync(`${root}${p}`, `${out}/${p}`, { recursive: true });
}
console.log('Built dist/');
