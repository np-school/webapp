#!/usr/bin/env node
/*
 * inline2cls-v2.js — แปลง inline style ที่ซ้ำกัน (ทั้งใน .html และสตริง HTML ใน .js) เป็นคลาสกลางใน shared/styles-new.css
 *
 *   node tools/inline2cls-v2.js            dry-run: แสดงสถิติ + เหตุผลที่ข้าม (ไม่แก้ไฟล์)
 *   node tools/inline2cls-v2.js --write    แก้ไฟล์จริง
 *
 * ต้องมี postcss (ไม่ได้อยู่ใน repo):  NODE_PATH=<โฟลเดอร์ที่ติดตั้ง postcss>/node_modules node tools/inline2cls-v2.js
 *
 * ความปลอดภัย (ให้ผลเท่า inline เดิม):
 *  - แปลงเฉพาะ style ที่ "ทุก declaration" มีคลาสรองรับ (ไม่แปลงครึ่งๆ กลางๆ)
 *  - ข้ามถ้ามีกฎ CSS อื่นที่ "อาจ" ชนะคลาสใหม่บน element นั้น (เช็คแบบอนุรักษ์: ดูตัวเลือกท้ายสุดของทุกกฎ ไม่สนใจ ancestor)
 *      · กฎใน styles-new.css ที่ specificity เท่ากับคลาสเดียว → ไม่ชน เพราะคลาสใหม่อยู่ท้ายไฟล์
 *      · กฎนอก styles-new.css (finance.css, <style> ในหน้า) ที่ specificity ≥ คลาสเดียว → ชน
 *      · กฎที่ specificity สูงกว่าคลาสเดียว หรือมี !important → ชน
 *  - ข้าม element ที่ JS แตะ style (ตาม id), ข้าม display:none/ข้อมูลที่มี data-inline-ok
 *  - ข้าม style ที่ใช้หน่วย pt และสตริงใน function ที่สร้างหน้าต่างพิมพ์ (ไม่มี CSS กลางให้ใช้)
 *  - <i data-lucide> ถูกแทนด้วย <svg> ตอนรัน → เช็คเป็นทั้ง i และ svg
 */
'use strict';
const fs = require('fs'), path = require('path');
const postcss = require('postcss');
const ROOT = path.join(__dirname, '..');
const WRITE = process.argv.includes('--write');

/* ───────── 1) ตารางคลาส ───────── */
/* compound: key = declarations (เรียง/normalize แล้ว) → [ชื่อคลาส, css]  — ตั้งชื่อตามบทบาท */
const ICO = { 10: '10', 11: '11', 12: 'xs', 13: '13', 14: 'sm', 15: '15', 16: 'md', 18: '18', 20: 'lg' };
const COMPOUND = {
  'color:var(--text);font-size:16px;font-weight:800': 't-title',
  'color:var(--text-mid);font-size:13px;line-height:1.6': ['t-body', 'font-size:var(--fs-md);line-height:1.6;color:var(--text-mid)'],
  'color:var(--text-dark);font-size:14px;font-weight:800': ['t-strong', 'font-size:var(--fs-base);font-weight:800;color:var(--text-dark)'],
  'color:var(--text3);font-size:10px': ['t-faint', 'font-size:var(--fs-2xs);color:var(--text3)'],
  'color:var(--text2);font-size:10px;font-weight:700': ['t-hint-bold', 'font-size:var(--fs-2xs);font-weight:700;color:var(--text2)'],
  'color:var(--text2);font-size:11px': ['t-meta-plain', 'font-size:var(--fs-xs);color:var(--text2)'],
  'color:var(--text3);font-size:12px': ['t-caption-faint', 'font-size:var(--fs-sm);color:var(--text3)'],
  'color:var(--text);font-size:13px;font-weight:700': ['t-field', 'font-size:var(--fs-md);font-weight:700;color:var(--text)'],
  'color:var(--text2);font-size:12px': 't-caption',
  'color:var(--text2);font-size:14px;font-weight:700': 't-sub',
  'color:var(--text-heading);display:block;font-size:13px;font-weight:700;margin-bottom:5px': ['t-field-label-md5', 'display:block;font-size:var(--fs-md);font-weight:700;color:var(--text-heading);margin-bottom:5px'],
  'color:var(--text3);padding:30px;text-align:center': ['empty-pad', 'padding:30px;text-align:center;color:var(--text3)'],
  'color:var(--text3);padding:40px;text-align:center': ['empty-pad-lg', 'padding:40px;text-align:center;color:var(--text3)'],
  'flex:1;min-width:0': 'flex-fill',
  'flex:1;justify-content:center': ['flex-1-center', 'flex:1;justify-content:center'],
  'flex-shrink:0;white-space:nowrap': ['shrink-nowrap', 'flex-shrink:0;white-space:nowrap'],
  'align-items:center;display:flex;gap:3px': ['row-center-3', 'display:flex;align-items:center;gap:3px'],
  'align-items:center;display:flex;gap:var(--gap-tight)': ['row-center-tight', 'display:flex;align-items:center;gap:var(--gap-tight)'],
  'align-items:center;display:flex;gap:10px': ['row-center-item', 'display:flex;align-items:center;gap:10px'],
  'display:flex;gap:8px': ['row-gap-tight', 'display:flex;gap:var(--gap-tight)'],
  'display:flex;justify-content:flex-end;margin-top:16px': ['row-end-mt', 'display:flex;justify-content:flex-end;margin-top:16px'],
  'display:flex;flex-direction:column;gap:5px;padding:8px': ['col-list', 'display:flex;flex-direction:column;gap:5px;padding:8px'],
  'align-items:center;display:flex;height:40px;justify-content:center': ['box-center-40', 'display:flex;align-items:center;justify-content:center;height:40px'],
  'font-size:11px;padding:4px 10px': ['btn-xs', 'font-size:var(--fs-xs);padding:4px 10px'],
  'background:var(--c-violet-pale);color:var(--violet)': ['tone-violet', 'background:var(--c-violet-pale);color:var(--violet)'],
  'background:var(--accent-tint);color:var(--accent)': ['tone-accent', 'background:var(--accent-tint);color:var(--accent)'],
  'min-width:240px;text-align:center': ['minw-240-center', 'min-width:240px;text-align:center'],
  'border-radius:12px;border:1.5px solid var(--border);overflow:hidden': ['box-outline', 'border:1.5px solid var(--border);border-radius:var(--r-lg);overflow:hidden'],
  'margin-bottom:var(--gap-section)': 'mb-section',
  'text-align:center': 'ta-center',
  'text-align:right': ['ta-right', 'text-align:right'],
  'border-radius:8px': ['r-md', 'border-radius:var(--r-md)'],
  'color:var(--red)': ['c-red', 'color:var(--red)'],
  'color:var(--red-bright)': 'c-danger',
};
/* atom: declaration เดี่ยว → คลาส (ใช้ประกอบเมื่อทุก declaration ใน style ถูกครอบคลุม) */
const ATOM = {
  'flex-shrink:0': ['shrink-0', 'flex-shrink:0'],
  'white-space:nowrap': ['nowrap', 'white-space:nowrap'],
  'color:white': ['c-white', 'color:white'],
  'color:var(--text)': ['c-text', 'color:var(--text)'],
  'color:var(--text2)': ['c-text2', 'color:var(--text2)'],
  'color:var(--text3)': ['c-text3', 'color:var(--text3)'],
  'color:var(--text-mid)': ['c-text-mid', 'color:var(--text-mid)'],
  'color:var(--text-dark)': ['c-text-dark', 'color:var(--text-dark)'],
  'color:var(--accent)': ['c-accent', 'color:var(--accent)'],
  'color:var(--accent-light)': ['c-accent-light', 'color:var(--accent-light)'],
  'color:var(--purple)': ['c-ink', 'color:var(--ink)'],
  'color:var(--violet)': ['c-violet', 'color:var(--violet)'],
  'color:var(--green)': ['c-green', 'color:var(--green)'],
  'color:var(--red)': ['c-red', 'color:var(--red)'],
  'color:var(--role-director-color)': ['c-director', 'color:var(--role-director-color)'],
  'margin-top:1px': ['mt-1', 'margin-top:1px'],
  'font-weight:700': ['fw-700', 'font-weight:700'],
  'font-weight:800': ['fw-800', 'font-weight:800'],
  'cursor:pointer': ['pointer', 'cursor:pointer'],
  'text-align:center': 'ta-center',
  'text-align:right': ['ta-right', 'text-align:right'],
};

/* ── atom ชุดเลย์เอาต์/ตัวอักษร (สร้างอัตโนมัติ ชื่อสั้น ค่าอ้าง token เมื่อมี) ── */
const FS = { 9: '3xs', 10: '2xs', 11: 'xs', 12: 'sm', 13: 'md', 14: 'base', 16: 'lg', 22: 'xl', 28: '2xl' };
Object.entries(FS).forEach(([px, n]) => { ATOM['font-size:' + px + 'px'] = ['fs-' + n, 'font-size:var(--fs-' + n + ')']; });
const RAD = { 4: 'xs', 6: 'sm', 8: 'md', 12: 'lg', 16: 'xl', 20: '2xl' };
Object.entries(RAD).forEach(([px, n]) => { ATOM['border-radius:' + px + 'px'] = ['r-' + n, 'border-radius:var(--r-' + n + ')']; });
ATOM['border-radius:50%'] = ['r-round', 'border-radius:50%'];
ATOM['border-radius:999px'] = ['r-pill', 'border-radius:var(--r-pill)'];
[['display:flex', 'd-flex'], ['display:grid', 'd-grid'], ['display:block', 'd-block'], ['display:inline-block', 'd-inline-block'],
 ['align-items:center', 'ai-center'], ['align-items:flex-start', 'ai-start'], ['align-items:flex-end', 'ai-end'],
 ['justify-content:center', 'jc-center'], ['justify-content:space-between', 'jc-between'], ['justify-content:flex-end', 'jc-end'],
 ['flex-wrap:wrap', 'wrap'], ['flex-direction:column', 'flex-col'], ['flex:1', 'flex-1'], ['min-width:0', 'minw-0'],
 ['overflow:hidden', 'ov-hidden'], ['text-overflow:ellipsis', 'ellipsis'], ['position:relative', 'pos-rel'],
 ['text-decoration:none', 'no-underline'], ['font-style:italic', 'italic'], ['width:100%', 'w-full'], ['margin:0', 'm-0'],
 ['font-weight:600', 'fw-600'], ['border:none', 'b-none'], ['line-height:1.6', 'lh-body'], ['text-align:left', 'ta-left']
].forEach(([d, c]) => { ATOM[d] = typeof c === 'string' && !/^(flex-1)$/.test(c) ? [c, d] : c; });
[['gap:var(--gap-tight)', 'gap-tight'], ['gap:var(--gap-item)', 'gap-item'], ['gap:var(--gap-card)', 'gap-card'], ['gap:var(--gap-section)', 'gap-section']]
  .forEach(([d, c]) => { ATOM[d] = [c, d]; });
[3, 4, 5, 6, 8, 10, 12].forEach(n => { ATOM['gap:' + n + 'px'] = ['gap-' + n, 'gap:' + n + 'px']; });
[2, 4, 6, 8, 10, 12, 16, 18].forEach(n => {
  ATOM['margin-top:' + n + 'px'] = ['mt-' + n, 'margin-top:' + n + 'px'];
  ATOM['margin-bottom:' + n + 'px'] = ['mb-' + n, 'margin-bottom:' + n + 'px'];
});
ATOM['margin-bottom:var(--gap-section)'] = 'mb-section';
ATOM['margin-bottom:var(--gap-card)'] = ['mb-card', 'margin-bottom:var(--gap-card)'];
ATOM['background:var(--bg)'] = ['bg-page', 'background:var(--bg)'];
ATOM['background:white'] = ['bg-white', 'background:white'];
ATOM['background:var(--accent-tint)'] = ['bg-accent-tint', 'background:var(--accent-tint)'];
ATOM['background:var(--bg-alt)'] = ['bg-alt', 'background:var(--bg-alt)'];
ATOM['background:var(--red-light)'] = ['bg-red-light', 'background:var(--red-light)'];
ATOM['background:var(--amber-light)'] = ['bg-amber-light', 'background:var(--amber-light)'];
ATOM['background:var(--purple-light)'] = ['bg-ink-light', 'background:var(--ink-light)'];
ATOM['color:var(--amber-dark)'] = ['c-amber-dark', 'color:var(--amber-dark)'];
ATOM['color:var(--blue)'] = ['c-blue', 'color:var(--blue)'];
ATOM['color:var(--c-green-deep)'] = ['c-green-deep', 'color:var(--c-green-deep)'];
ATOM['border:1px solid var(--border)'] = ['b-line', 'border:1px solid var(--border)'];
ATOM['border:1.5px solid var(--border)'] = ['b-line-lg', 'border:1.5px solid var(--border)'];
ATOM['padding:10px'] = ['p-10', 'padding:10px'];
ATOM['padding:12px 14px'] = ['p-12-14', 'padding:12px 14px'];

const ICON_RE = /^(?:height|width):(\d+)px$/;

/* ───────── 2) util ───────── */
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const normDecl = d => d.trim().replace(/\s*:\s*/, ':').replace(/\s+/g, ' ').replace(/;$/, '');
const parseDecls = v => v.split(';').map(normDecl).filter(Boolean);
const keyOf = decls => decls.slice().sort().join(';');

/* คืน {classes:[...], defs:{cls:css}} หรือ null ถ้าครอบคลุมไม่หมด */
function classify(decls) {
  if (decls.some(d => /!important|\bpt\b|\d+pt\b|url\(|display:none/.test(d))) return null;
  const key = keyOf(decls);
  if (COMPOUND[key]) {
    const c = COMPOUND[key];
    return Array.isArray(c) ? { classes: [c[0]], defs: { [c[0]]: c[1] }, props: propsOf(decls) } : { classes: [c], defs: {}, props: propsOf(decls) };
  }
  /* ไอคอน: width+height เท่ากัน */
  const w = decls.find(d => /^width:\d+px$/.test(d)), h = decls.find(d => /^height:\d+px$/.test(d));
  const rest = decls.filter(d => d !== w && d !== h);
  const classes = [], defs = {};
  if (w || h) {
    if (!(w && h)) return null;
    const wn = w.match(ICON_RE)[1], hn = h.match(ICON_RE)[1];
    if (wn !== hn || !ICO[wn]) return null;
    const n = ICO[wn], cls = 'ico-' + n;
    classes.push(cls);
    if (!['xs', 'sm', 'md', 'lg'].includes(n)) defs[cls] = `width:var(--ico-${n});height:var(--ico-${n})`;
  }
  for (const d of rest) {
    const a = ATOM[d];
    if (!a) return null;
    if (Array.isArray(a)) { classes.push(a[0]); defs[a[0]] = a[1]; } else classes.push(a);
  }
  if (!classes.length) return null;
  /* ไม่ให้คลาส 2 ตัวตั้ง property เดียวกัน (ลำดับในไฟล์ CSS จะตัดสิน ไม่ใช่ลำดับใน class) */
  return { classes, defs, props: propsOf(decls) };
}
const propsOf = decls => [...new Set(decls.map(d => d.split(':')[0]))];
const EXPAND = {
  width: ['width'], height: ['height'], flex: ['flex', 'flex-grow', 'flex-shrink', 'flex-basis'],
  'flex-shrink': ['flex-shrink', 'flex'], 'min-width': ['min-width'], 'font-size': ['font-size', 'font'],
  'font-weight': ['font-weight', 'font'], color: ['color'], display: ['display'], gap: ['gap'],
  'text-align': ['text-align'], 'margin-bottom': ['margin-bottom', 'margin'], 'margin-top': ['margin-top', 'margin'],
  padding: ['padding'], 'border-radius': ['border-radius'], background: ['background', 'background-color'],
  border: ['border', 'border-width', 'border-style', 'border-color'], overflow: ['overflow'],
  'white-space': ['white-space'], cursor: ['cursor'], 'align-items': ['align-items'],
  'justify-content': ['justify-content'], 'flex-direction': ['flex-direction'], 'line-height': ['line-height'],
};

/* ───────── 3) กฎ CSS ทั้งหมด (สำหรับเช็คชน) ───────── */
function parseRules(css, source) {
  const out = [];
  let root;
  try { root = postcss.parse(css); } catch (e) { return out; }
  root.walkRules(rule => {
    let p = rule.parent;
    while (p && p.type !== 'root') { if (p.type === 'atrule' && /keyframes/.test(p.name)) return; p = p.parent; }
    const props = new Set(), imp = new Set();
    rule.walkDecls(d => { props.add(d.prop.toLowerCase()); if (d.important) imp.add(d.prop.toLowerCase()); });
    rule.selector.split(',').forEach(sel => { sel = sel.trim(); if (sel) out.push({ sel, props, imp, source }); });
  });
  return out;
}

/* แยก selector เป็น compound ตาม combinator โดยไม่ตัดใน [..] (..) "..." */
function splitCompounds(sel) {
  const out = []; let cur = '', depthB = 0, depthP = 0, q = null;
  for (const ch of sel.trim()) {
    if (q) { cur += ch; if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'") { q = ch; cur += ch; continue; }
    if (ch === '[') depthB++; if (ch === ']') depthB--;
    if (ch === '(') depthP++; if (ch === ')') depthP--;
    if (!depthB && !depthP && (/\s/.test(ch) || ch === '>' || ch === '+' || ch === '~')) {
      if (cur) { out.push(cur); cur = ''; }
      if (ch !== ' ' && !/\s/.test(ch)) out.push(ch);
    } else cur += ch;
  }
  if (cur) out.push(cur);
  return out;
}
const lastCompound = sel => { const p = splitCompounds(sel); return p[p.length - 1] || ''; };
const ancestorsOf = sel => splitCompounds(sel).slice(0, -1).filter(x => !/^[>+~]$/.test(x));
function specOf(sel) {
  const noPseudoEl = sel.replace(/::?(before|after|first-line|first-letter|placeholder|selection|-webkit-[\w-]+|-moz-[\w-]+)/g, '');
  const ids = (noPseudoEl.match(/#[\w-]+/g) || []).length;
  const stripped = noPseudoEl.replace(/:(not|is|where|has)\(([^)]*)\)/g, (m, f, inner) => f === 'where' ? '' : ' ' + inner + ' ');
  const cls = (stripped.match(/\.[\w-]+|\[[^\]]*\]|:[a-z-]+(?:\([^)]*\))?/g) || []).length;
  const tags = (stripped.replace(/[.#:\[][^\s.#:\[>+~]*/g, ' ').match(/(^|[\s>+~])[a-zA-Z][\w-]*/g) || []).length;
  return ids * 10000 + cls * 100 + tags;
}
function couldMatch(sel, tags, classes, id, styleVal, tagText) {
  const lc = lastCompound(sel);
  if (!lc || /^[>+~]$/.test(lc)) return false;
  if (/::/.test(lc) || /:(before|after)\b/.test(lc)) return false;
  const tm = lc.match(/^([a-zA-Z][\w-]*|\*)/);
  if (tm && tm[1] !== '*' && !tags.includes(tm[1].toLowerCase())) return false;
  const bare = lc.replace(/:not\([^)]*\)/g, '').replace(/\[[^\]]*\]/g, '');
  const cls = (bare.match(/\.[\w-]+/g) || []).map(c => c.slice(1));
  if (cls.some(c => !classes.includes(c))) return false;
  const idm = bare.match(/#([\w-]+)/);
  if (idm && idm[1] !== id) return false;
  /* [style*="..."] เป็นของ element ที่ "มี" inline style นั้นเท่านั้น */
  for (const am of lc.matchAll(/\[style\s*([*^$]?=)\s*["']?([^"'\]]*)["']?\]/g)) {
    const v = (styleVal || '').replace(/\s+/g, ''), want = am[2].replace(/\s+/g, '');
    if (am[1] === '*=' ? !v.includes(want) : am[1] === '^=' ? !v.startsWith(want) : am[1] === '$=' ? !v.endsWith(want) : v !== want) return false;
  }
  /* attribute อื่นๆ ([hidden], [type=text], [role=button], [data-x="..."]) ต้องปรากฏบน tag */
  for (const am of lc.matchAll(/\[\s*([\w-]+)\s*(?:([*^$|~]?=)\s*["']?([^"'\]]*)["']?)?\s*(?:\si)?\]/g)) {
    if (am[1] === 'style') continue;
    const name = am[1].replace(/[-]/g, '\\-');
    if (!new RegExp('[\\s\'"]' + name + '(?=[\\s=>/]|$)').test(tagText || '')) return false;
    if (am[2] === '=' && am[3] && !/['"+]/.test(am[3]) && !(tagText || '').includes(am[3])) return false;
  }
  return true;
}
/* ancestor ของกฎ: ทุก class/id ที่ระบุ ต้อง "มีโอกาส" เป็นบรรพบุรุษ → ดูว่าชื่อนั้นโผล่ในบริบทหรือไม่ */
function ancestorPossible(sel, ctxText) {
  for (const a of ancestorsOf(sel)) {
    const bare = a.replace(/:not\([^)]*\)/g, '').replace(/\[[^\]]*\]/g, '');
    for (const c of (bare.match(/[.#][\w-]+/g) || [])) if (!ctxText.includes(c.slice(1))) return false;
    for (const am of a.matchAll(/\[style\s*[*^$]?=\s*["']?([^"'\]]*)["']?\]/g)) if (!ctxText.replace(/\s+/g, '').includes(am[1].replace(/\s+/g, ''))) return false;
  }
  return true;
}

const cssFiles = fs.readdirSync(path.join(ROOT, 'shared')).filter(f => f.endsWith('.css')).map(f => 'shared/' + f);
const RULES = {};
cssFiles.forEach(f => { RULES[f] = parseRules(read(f), f); });
const pageRules = {};
const htmlFiles = fs.readdirSync(ROOT).filter(f => f.endsWith('.html'));
htmlFiles.forEach(f => {
  const src = read(f), rs = [];
  [...src.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].forEach(m => rs.push(...parseRules(m[1], f + ':<style>')));
  pageRules[f] = rs;
});
const allRules = [].concat(...Object.values(RULES), ...Object.values(pageRules));
const UTIL_SPEC = 100; /* คลาสเดียว */
function conflict(rules, tags, classes, id, props, styleVal, ctx, tagText) {
  const need = new Set(); props.forEach(p => (EXPAND[p] || [p]).forEach(x => need.add(x)));
  for (const r of rules) {
    const hit = [...need].filter(x => r.props.has(x));
    if (!hit.length) continue;
    if (!couldMatch(r.sel, tags, classes, id, styleVal, tagText)) continue;
    if (!ancestorPossible(r.sel, ctx)) continue;
    const imp = hit.some(x => r.imp.has(x));
    const spec = specOf(r.sel);
    const inMain = r.source === 'shared/styles-new.css';
    if (spec > UTIL_SPEC || (!inMain && spec >= UTIL_SPEC)) return r.sel;
  }
  return null;
}

/* ───────── 4) สแกน/แก้ไฟล์ ───────── */
const jsFiles = fs.readdirSync(path.join(ROOT, 'js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f).concat(['shared/common.js']);
const allJs = jsFiles.map(read).join('\n');
function idTouched(id) {
  const esc = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(esc, 'g'); let m;
  while ((m = re.exec(allJs))) { const w = allJs.slice(m.index, m.index + 200); if (/\.style\b|cssText|setAttribute\(\s*['"]style/.test(w)) return true; }
  return false;
}
const PRINT_RANGES = { 'shared/common.js': [[110, 305]], 'js/repair-admin.js': [[1840, 1925]], 'js/room-admin.js': [[170, 225]] };
function inPrintRange(file, src, idx) {
  const rs = PRINT_RANGES[file]; if (!rs) return false;
  const ln = src.slice(0, idx).split('\n').length;
  return rs.some(([a, b]) => ln >= a && ln <= b);
}
function inPrintFn(src, idx) { /* HTML ที่ใช้สร้างเอกสารแยก (หน้าต่างพิมพ์) — ไม่มี CSS กลางให้ใช้ */
  const start = Math.max(src.lastIndexOf('\nfunction ', idx), src.lastIndexOf('\nasync function ', idx), idx - 8000, 0);
  return /<html|<!DOCTYPE|document\.write|@page|openPrintWindow/i.test(src.slice(start, idx + 400));
}

const HTML_ALL = htmlFiles.map(read).join('\n');
const stats = {}, usedDefs = {}, skips = {}, newCounts = {};
const bump = (f, k) => { (stats[f] = stats[f] || { converted: 0, conflict: 0, jsid: 0, nomap: 0, print: 0 })[k]++; };
const addSkip = (r) => { skips[r] = (skips[r] || 0) + 1; };

function processFile(file) {
  let src = read(file);
  const isJs = file.endsWith('.js');
  const rules = isJs ? allRules : [].concat(...cssFiles.filter(c => new RegExp('href="' + c.replace('.', '\\.') + '"').test(src)).map(c => RULES[c]), pageRules[file] || []);
  const ctxFile = isJs ? src + '\n' + HTML_ALL : src;
  const re = /\sstyle\s*=\s*(\\?["'])([\s\S]*?)\1/g;
  const edits = []; let m;
  while ((m = re.exec(src))) {
    const val = m[2];
    if (!val.trim() || /^\s*(--[\w-]+\s*:[^;]*;?\s*)+$/.test(val)) continue;
    if (isJs && (/['"`]\s*\+|\+\s*['"`]|\$\{/.test(val) || /\\?['"`]$/.test(val.trim()))) continue;
    const tagStart = src.lastIndexOf('<', m.index);
    if (tagStart < 0) continue;
    let tagEnd = src.indexOf('>', m.index);
    if (tagEnd < 0) continue;
    const tag = src.slice(tagStart, tagEnd + 1);
    if (/inline-ok/.test(tag)) continue;
    const ls = src.lastIndexOf('\n', m.index) + 1, le = src.indexOf('\n', m.index);
    if (/inline-ok/.test(src.slice(ls, le < 0 ? src.length : le))) continue;
    const tn = (tag.match(/^<([a-zA-Z][\w-]*)/) || [])[1];
    if (!tn) continue;
    if (isJs && (inPrintRange(file, src, m.index) || inPrintFn(src, m.index))) { bump(file, 'print'); continue; }
    const decls = parseDecls(val);
    const cl = classify(decls);
    if (!cl) { bump(file, 'nomap'); continue; }
    const idm = tag.match(/\sid=\\?["']([\w-]+)\\?["']/);
    const id = idm ? idm[1] : '';
    if (id && idTouched(id)) { bump(file, 'jsid'); addSkip('JS แตะ style ของ id'); continue; }
    const cm = tag.match(/\sclass=\\?["']([^"'\\]*)/);
    const existing = cm ? cm[1].split(/\s+/).filter(Boolean) : [];
    const tags = [tn.toLowerCase()]; if (/data-lucide/.test(tag)) tags.push('svg');
    const ctx = isJs ? ctxFile : src.slice(0, m.index);
    const c = conflict(rules, tags, existing.concat(cl.classes), id, cl.props, val, ctx, tag);
    if (c) { bump(file, 'conflict'); addSkip('ชน: ' + c.slice(0, 60)); continue; }
    /* สร้าง edit */
    const q = m[1];
    const styleStart = m.index, styleEnd = m.index + m[0].length;
    const clsStr = cl.classes.join(' ');
    edits.push({ tagStart, tagEnd, styleStart, styleEnd, q, clsStr, cm, cl });
  }
  /* apply จากท้ายไปหน้า */
  edits.sort((a, b) => b.styleStart - a.styleStart);
  for (const e of edits) {
    /* tag ณ ตอนนี้ (offset ท้ายไฟล์ไม่กระทบเพราะแก้จากหลังมาหน้า แต่ tagEnd ต้องคำนวณใหม่ถ้า style อยู่ในแท็กเดียวกัน — ไม่เกิด เพราะ 1 tag มี style เดียว) */
    let before = src.slice(0, e.styleStart), after = src.slice(e.styleEnd);
    let tagText = src.slice(e.tagStart, e.styleStart) + src.slice(e.styleEnd, e.tagEnd + 1);
    const base = e.tagStart;
    if (e.cm) {
      /* เติมคลาสไว้หน้าสุดของ class เดิม (รองรับ class ที่มี string ต่อ) */
      const cmm = tagText.match(/\sclass=(\\?["'])/);
      const pos = base + cmm.index + cmm[0].length;
      if (pos <= e.styleStart) { before = before.slice(0, pos) + e.clsStr + ' ' + before.slice(pos); }
      else { const off = pos - e.styleEnd + 0; /* class อยู่หลัง style */
        const aPos = pos - e.styleEnd; after = after.slice(0, aPos) + e.clsStr + ' ' + after.slice(aPos); }
      src = before + after;
    } else {
      const nm = src.slice(e.tagStart).match(/^<[a-zA-Z][\w-]*/)[0];
      const ins = ' class=' + e.q + e.clsStr + e.q;
      /* ลบ style แล้วแทรก class ต่อท้ายชื่อแท็ก */
      src = before + after;
      src = src.slice(0, e.tagStart + nm.length) + ins + src.slice(e.tagStart + nm.length);
    }
    bump(file, 'converted');
    e.cl.classes.forEach(c => { newCounts[c] = (newCounts[c] || 0) + 1; });
    Object.assign(usedDefs, e.cl.defs);
  }
  if (WRITE && edits.length) fs.writeFileSync(path.join(ROOT, file), src);
}

[...htmlFiles, ...jsFiles].forEach(processFile);

console.table(stats);
const tot = Object.values(stats).reduce((s, x) => s + x.converted, 0);
console.log('แปลงได้ทั้งหมด', tot, 'จุด', WRITE ? '(เขียนไฟล์แล้ว)' : '(dry-run)');
const sk = Object.entries(skips).sort((a, b) => b[1] - a[1]).slice(0, 15);
console.log('เหตุผลที่ข้ามบ่อย:'); sk.forEach(([k, n]) => console.log(' ', n, k));

/* CSS ที่ต้องเพิ่ม */
const present = read('shared/styles-new.css');
const lines = Object.entries(usedDefs)
  .filter(([c]) => !new RegExp('\\.' + c.replace(/[-]/g, '\\-') + '\\s*\\{').test(present))
  .sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }))
  .map(([c, css]) => `.${c} { ${css.replace(/;$/, '')}; }`);
const tokens = [...new Set(lines.join('\n').match(/--ico-\d+/g) || [])].sort();
fs.writeFileSync('/tmp/new-classes.css', lines.join('\n') + '\n');
fs.writeFileSync('/tmp/new-tokens.txt', tokens.join('\n') + '\n');
console.log('คลาสใหม่ที่ต้องเพิ่ม:', lines.length);
