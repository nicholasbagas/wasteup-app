// Membuat satu file HTML mandiri untuk generator QR per botol.
// Pakai: node tools/qr-generator/build.mjs [keluaran.html]   (butuh esbuild: npx --yes esbuild@0.24.2 terpasang otomatis)
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = process.argv[2] ?? path.join(here, '../../dist-qr/index.html');
const js = execFileSync('npx', ['--yes', 'esbuild@0.24.2', path.join(here, 'main.ts'), '--bundle', '--format=iife', '--target=es2020', '--minify', '--legal-comments=none'], { encoding: 'utf8', maxBuffer: 1 << 26 });
const page = fs.readFileSync(path.join(here, 'page.html'), 'utf8');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, page.replace('<!--APP-->', () => `<script>${js.replace(/<\/script/gi, '<\\/script')}</script>`));
console.log(`OK ${out} (${(fs.statSync(out).size / 1024).toFixed(1)} KB)`);
