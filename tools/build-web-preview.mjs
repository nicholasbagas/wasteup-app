// Membuat satu file HTML mandiri dari hasil `expo export -p web` (build Pratinjau UI).
// Pakai: EXPO_PUBLIC_UI_PREVIEW=1 npx expo export -p web --output-dir dist-web && node tools/build-web-preview.mjs dist-web out.html
import fs from 'node:fs';
import path from 'node:path';
const [dir, out] = process.argv.slice(2);
let html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const m = html.match(/<script src="(\/_expo\/static\/js\/web\/entry-[^"]+\.js)" defer><\/script>/);
if (!m) throw new Error('entry bundle tidak ditemukan');
let js = fs.readFileSync(path.join(dir, m[1]), 'utf8');
const mime = { '.ttf': 'font/ttf', '.png': 'image/png' };
// Hanya Ionicons + Plus Jakarta Sans yang dipakai aplikasi; font lain diarahkan ke data kosong agar tidak memuat apa pun.
js = js.replace(/"\/assets\/([^"]+)"/g, (all, rel) => {
  const f = path.join(dir, 'assets', rel);
  const ext = path.extname(f);
  if (ext === '.ttf' && !/Ionicons|PlusJakartaSans/.test(rel)) return '"data:font/ttf;base64,"';
  if (!fs.existsSync(f)) return all;
  return `"data:${mime[ext] ?? 'application/octet-stream'};base64,${fs.readFileSync(f).toString('base64')}"`;
});
js = js.replace(/<\/script/gi, '<\\/script');
// localStorage bisa diblokir di frame sandbox: sediakan pengganti di memori agar aplikasi tetap jalan.
const guard = `<script>try{localStorage.setItem('__wu','1');localStorage.removeItem('__wu')}catch(e){var __m={};try{Object.defineProperty(window,'localStorage',{configurable:true,value:{getItem:function(k){return k in __m?__m[k]:null},setItem:function(k,v){__m[k]=String(v)},removeItem:function(k){delete __m[k]},clear:function(){__m={}},key:function(i){return Object.keys(__m)[i]||null},get length(){return Object.keys(__m).length}}})}catch(_){}}</script>`;
const meta = `<meta name="claude:search" content="Pratinjau UI aplikasi Android WasteUp yang dijalankan di browser: setor botol plastik ke mesin pintar, dapat poin, lihat saldo, riwayat, peta mesin, dan panel admin. Tampil dalam bingkai seukuran HP dengan data contoh. Mirip aplikasi reverse vending machine / bank sampah digital.">`;
html = html
  .replace('<title>WasteUp</title>', `<title>WasteUp · Pratinjau UI</title>\n    ${meta}\n    ${guard}`)
  .replace('<html lang="en">', '<html lang="id">')
  .replace('<link rel="icon" href="/favicon.ico"/>', '')
  .replace('<meta httpEquiv="X-UA-Compatible" content="IE=edge" />', '')
  .replace(m[0], () => `<script>${js}</script>`);
html = '<!DOCTYPE html>\n' + html.replace(/^<!doctype html>\s*/i, '');
fs.writeFileSync(out, html);
console.log(out, (html.length / 1024 / 1024).toFixed(2), 'MB');
