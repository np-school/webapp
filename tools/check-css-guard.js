#!/usr/bin/env node
/*
 * check-css-guard.js — กันไม่ให้ CSS กลับไปรกอีก (ไม่มี dependency)
 *
 *   node tools/check-css-guard.js            ตรวจ (exit 1 ถ้าผิด)
 *   node tools/check-css-guard.js --update   ล็อก baseline ใหม่ (ปฏิเสธถ้ามีไฟล์ที่ inline เพิ่ม; ใช้ --force เพื่อบังคับ)
 *
 * ตรวจ 3 อย่าง
 *  1. inline style แบบ static ต้องไม่เพิ่มจาก baseline (tools/style-baseline.json) — ratchet: ของเก่ายังอยู่ได้ แต่ห้ามเพิ่ม
 *     นับทั้ง *.html, js/*.js, shared/*.js ที่เขียน style="..." ตรงๆ
 *     ไม่นับ: (ก) style ที่มีแต่ custom property เช่น style="--pct:40%"
 *             (ข) ค่าที่ JS ต่อ string คำนวณตอนรัน เช่น style="width:' + p + '%"
 *             (ค) element/บรรทัดที่มี marker  data-inline-ok  (ใช้เมื่อ JS ต้องสลับ style.display เอง เช่น #myApp)
 *  2. คลาส utility ของเรา (prefix ใน UTIL_PREFIXES) ที่ใช้ใน HTML/JS ต้องมีนิยามใน shared/*.css
 *     กันบั๊กเงียบแบบเดียวกับ var(--x) ที่ไม่มีนิยาม (รวมถึงคลาส Tailwind ที่ถูก purge ไปแล้ว)
 *  3. ใน CSS ต้องไม่มีตัวปิดคอมเมนต์ลอยๆ ที่ไม่มีตัวเปิดคู่กัน (เช่น ข้อความในคอมเมนต์เผลอมีดาวตามด้วยสแลช จะปิดคอมเมนต์ก่อนเวลา
 *     แล้วเบราว์เซอร์จะกลืนตัวแปรบรรทัดถัดไปทิ้งเงียบๆ)
 */
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const BASELINE = path.join(__dirname, 'style-baseline.json');
const UTIL_PREFIXES = ['ico-', 't-', 'ta-', 'mb-', 'mt-', 'c-', 'bg-', 'fs-', 'fw-', 'r-', 'gap-', 'd-', 'ai-', 'jc-', 'm-0', 'p-', 'b-', 'lh-', 'tone-', 'box-', 'col-', 'empty-pad', 'flex-', 'row-', 'access-denied', 'btn-link-', 'btn-xs', 'shrink-', 'minw-', 'pos-rel', 'ov-hidden', 'ellipsis', 'nowrap', 'wrap', 'pointer', 'italic', 'no-underline', 'w-full'];
const args = process.argv.slice(2);

const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const list = (dir, ext) => {
  const d = path.join(ROOT, dir);
  return fs.existsSync(d) ? fs.readdirSync(d).filter(f => f.endsWith(ext)).map(f => path.join(dir, f)) : [];
};
const htmlFiles = list('.', '.html').map(f => f.replace(/^\.\//, ''));
const jsFiles = [...list('js', '.js'), ...list('shared', '.js')];
const cssFiles = list('shared', '.css');
const lineOf = (s, i) => s.slice(0, i).split('\n').length;

/* ── 1. นับ inline style ── */
const customPropsOnly = v => /^\s*(--[\w-]+\s*:[^;]*;?\s*)+$/.test(v);
function scanInline(file) {
  const src = read(file), isJs = file.endsWith('.js'), hits = [];
  const re = /\sstyle\s*=\s*(\\?["'])([\s\S]*?)\1/g;
  let m;
  while ((m = re.exec(src))) {
    const val = m[2];
    if (!val.trim() || customPropsOnly(val)) continue;
    if (isJs && /['"`]\s*\+|\+\s*['"`]|\$\{/.test(val)) continue;     /* dynamic: ต่อ string ใน JS */
    if (isJs && /\\?['"`]$/.test(val.trim())) continue;
    const tagStart = src.lastIndexOf('<', m.index), tagEnd = src.indexOf('>', m.index);
    const seg = src.slice(tagStart < 0 ? m.index : tagStart, tagEnd < 0 ? m.index + 200 : tagEnd);
    const ls = src.lastIndexOf('\n', m.index) + 1, le = src.indexOf('\n', m.index);
    const line = src.slice(ls, le < 0 ? src.length : le);
    if (/data-inline-ok|inline-ok/.test(seg) || /inline-ok/.test(line)) continue;
    hits.push({ line: lineOf(src, m.index), val: val.trim().slice(0, 70) });
  }
  if (isJs) { /* cssText ก้อนคงที่ */
    const re2 = /\.style\.cssText\s*=\s*(['"`])([^'"`+$]*)\1/g;
    while ((m = re2.exec(src))) hits.push({ line: lineOf(src, m.index), val: 'cssText: ' + m[2].trim().slice(0, 60) });
  }
  return hits;
}
const counts = {}, details = {};
[...htmlFiles, ...jsFiles].forEach(f => { const h = scanInline(f); if (h.length) { counts[f] = h.length; details[f] = h; } });

if (args.includes('--update')) {
  const old = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : {};
  const first = !fs.existsSync(BASELINE);
  const up = Object.keys(counts).filter(f => counts[f] > (old[f] || 0));
  if (!first && up.length && !args.includes('--force')) {
    console.error('✗ ไม่อัปเดต baseline: ไฟล์เหล่านี้ inline เพิ่ม → แก้เป็นคลาสก่อน (หรือใช้ --force ถ้าจำเป็นจริงๆ):\n  ' + up.join('\n  '));
    process.exit(1);
  }
  const sorted = Object.fromEntries(Object.keys(counts).sort().map(k => [k, counts[k]]));
  fs.writeFileSync(BASELINE, JSON.stringify(sorted, null, 2) + '\n');
  console.log('✓ เขียน baseline แล้ว: รวม ' + Object.values(counts).reduce((a, b) => a + b, 0) + ' จุด ใน ' + Object.keys(counts).length + ' ไฟล์');
  process.exit(0);
}

let errors = 0;
const base = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : {};
for (const f of Object.keys(counts)) {
  if (counts[f] > (base[f] || 0)) {
    errors++;
    console.error(`✗ ${f}: inline style เพิ่มจาก ${base[f] || 0} เป็น ${counts[f]}`);
    details[f].slice(-Math.min(3, counts[f] - (base[f] || 0))).forEach(h => console.error(`    บรรทัด ${h.line}: ${h.val}`));
    console.error('    → ใช้คลาสที่มีอยู่ใน shared/styles-new.css (ดูหัวข้อ "วิธีเขียน CSS" ใน CLAUDE.md) หรือเพิ่มคลาสชื่ออ่านออก');
    console.error('      ถ้า JS ต้องสลับ style เอง (เช่น removeProperty("display")) ให้ใส่ data-inline-ok');
  }
}
let dropped = 0;
for (const f of Object.keys(base)) dropped += Math.max(0, base[f] - (counts[f] || 0));
if (dropped) console.log(`ℹ inline ลดลง ${dropped} จุดจาก baseline — รัน node tools/check-css-guard.js --update เพื่อล็อกค่าใหม่`);

/* ── 2. คลาส utility ที่ไม่มีนิยาม ── */
const defined = new Set();
cssFiles.forEach(f => {
  const css = read(f).replace(/\/\*[\s\S]*?\*\//g, '');
  (css.match(/\.-?[a-zA-Z_][\w-]*/g) || []).forEach(c => defined.add(c.slice(1)));
});
const isUtil = c => UTIL_PREFIXES.some(p => c.startsWith(p));
const missing = {};
[...htmlFiles, ...jsFiles].forEach(f => {
  const src = read(f);
  const re = /class(?:Name)?\s*=\s*\\?["']([^"'<>]*?)\\?["']/g;
  let m;
  while ((m = re.exec(src))) {
    m[1].split(/\s+/).forEach(c => {
      if (!c || /[+${}()]/.test(c) || c.endsWith('-')) return; /* ข้ามคลาสที่ JS ต่อ string */
      if (isUtil(c) && !defined.has(c)) (missing[c] = missing[c] || new Set()).add(f);
    });
  }
});
for (const c of Object.keys(missing)) {
  errors++;
  console.error(`✗ คลาส "${c}" ถูกใช้ใน ${[...missing[c]].join(', ')} แต่ไม่มีนิยามใน shared/*.css (พิมพ์ผิด หรือ Tailwind ที่ถูก purge ไปแล้ว)`);
}

/* ── 3. ตัวปิดคอมเมนต์ลอย (คอมเมนต์ถูกปิดก่อนเวลา) ── */
cssFiles.filter(f => !f.includes('tailwind-built')).forEach(f => {
  const s = read(f);
  let i = 0, inC = false;
  while (i < s.length) {
    if (!inC && s[i] === '/' && s[i + 1] === '*') { inC = true; i += 2; continue; }
    if (inC && s[i] === '*' && s[i + 1] === '/') { inC = false; i += 2; continue; }
    if (!inC && s[i] === '*' && s[i + 1] === '/') {
      errors++;
      console.error(`✗ ${f} บรรทัด ${lineOf(s, i)}: มี "*/" ที่ไม่มีคอมเมนต์เปิด — คอมเมนต์ก่อนหน้าถูกปิดก่อนเวลา (ดูว่ามี "*/" แฝงในข้อความคอมเมนต์ เช่น "--x-*/")`);
      break;
    }
    i++;
  }
  if (inC) { errors++; console.error(`✗ ${f}: คอมเมนต์ /* ไม่ถูกปิด`); }
});

const total = Object.values(counts).reduce((a, b) => a + b, 0);
if (errors) { console.error(`\n✗ พบปัญหา ${errors} รายการ`); process.exit(1); }
console.log(`✓ ผ่าน (inline static ${total} จุด ไม่เกิน baseline, คลาส utility มีนิยามครบ, คอมเมนต์ CSS ปกติ)`);
