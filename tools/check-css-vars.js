#!/usr/bin/env node
/* ══════════════════════════════════════════════════════════════
   tools/check-css-vars.js — ตรวจว่าทุก var(--x) ที่ใช้ มีนิยาม --x จริง
   รัน:  node tools/check-css-vars.js        (จาก root ของโปรเจกต์)
   ออกด้วย exit code 1 ถ้าเจอตัวแปรที่ไม่มีนิยาม (ใช้เป็น pre-commit / CI ได้)

   กติกา:
   - "นิยาม" = ที่ไหนก็ได้ที่มี  --ชื่อ :  (ไฟล์ CSS, <style>, inline style, สตริงใน JS, setProperty)
   - var(--x, fallback) ที่มี fallback ถือว่าปลอดภัย ไม่นับ
   - คอมเมนต์ถูกตัดทิ้งก่อนตรวจ (กันเจอ var(--x) ที่เขียนในคำอธิบาย)
   - ไม่ตรวจ shared/tailwind-built.css (ตัวแปร --tw-* เป็นของ Tailwind เอง)
   ══════════════════════════════════════════════════════════════ */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SKIP_DIR = new Set(['node_modules', '__MACOSX', '.git', 'functions', 'tools', 'tailwind-source']);
const SKIP_FILE = new Set(['tailwind-built.css']);
const EXT = new Set(['.html', '.js', '.css']);

function walk(dir, out) {
  fs.readdirSync(dir, { withFileTypes: true }).forEach(function (e) {
    if (e.isDirectory()) { if (!SKIP_DIR.has(e.name)) walk(path.join(dir, e.name), out); }
    else if (EXT.has(path.extname(e.name)) && !SKIP_FILE.has(e.name) && !/^(firebase-messaging-)?sw\.js$|^firebase-init\.js$/.test(e.name)) out.push(path.join(dir, e.name));
  });
  return out;
}
function stripComments(s) {
  /* คงจำนวนบรรทัดไว้ เพื่อรายงานเลขบรรทัดได้ตรง */
  const keepNl = function (m) { return m.replace(/[^\n]/g, ' '); };
  return s.replace(/\/\*[\s\S]*?\*\//g, keepNl)
          .replace(/<!--[\s\S]*?-->/g, keepNl)
          .replace(/^[ \t]*\/\/.*$/gm, keepNl);
}

const files = walk(ROOT, []);
const defined = new Set(), used = {};
files.forEach(function (f) {
  const src = fs.readFileSync(f, 'utf8');
  let m, re = /(--[a-zA-Z0-9_-]+)\s*:/g;
  while ((m = re.exec(src))) defined.add(m[1]);
  re = /setProperty\(\s*['"`](--[a-zA-Z0-9_-]+)/g;
  while ((m = re.exec(src))) defined.add(m[1]);
});
files.forEach(function (f) {
  const lines = stripComments(fs.readFileSync(f, 'utf8')).split('\n');
  lines.forEach(function (line, i) {
    const re = /var\(\s*(--[a-zA-Z0-9_-]+)\s*([,)])/g; let m;
    while ((m = re.exec(line))) {
      if (m[2] === ',') continue;                 /* มี fallback */
      if (defined.has(m[1])) continue;
      (used[m[1]] = used[m[1]] || []).push(path.relative(ROOT, f) + ':' + (i + 1));
    }
  });
});
const names = Object.keys(used).sort(function (a, b) { return used[b].length - used[a].length; });
if (!names.length) { console.log('✓ ไม่พบ CSS variable ที่ไม่มีนิยาม (' + defined.size + ' ตัวถูกนิยาม, ตรวจ ' + files.length + ' ไฟล์)'); process.exit(0); }
console.log('✗ พบ CSS variable ที่ใช้แต่ไม่มีนิยาม ' + names.length + ' ตัว:\n');
names.forEach(function (n) {
  const where = used[n];
  console.log('  ' + n + '  (' + where.length + ' จุด)  ' + where.slice(0, 3).join(', ') + (where.length > 3 ? ' …' : ''));
});
process.exit(1);
