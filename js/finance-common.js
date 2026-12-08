/* ══════════════════════════════════════════════════════════════
   finance-common.js — ส่วนที่ใช้ร่วมกันของระบบ "ส่งเอกสารการเงินและพัสดุ"
   ใช้โดย finance-user.html (ครู) และ finance-admin.html (เจ้าหน้าที่)
   ต้อง <script> ไฟล์นี้ก่อน finance-user.js / finance-admin.js
   Collections: financeDocs, counters (finloan-<ปีงบ>)
   ขั้นตอนเอกสารฝ่ายพัสดุ (ชุดเบิกจัดซื้อ/จัดจ้าง, เงินเดือนลูกจ้าง): s1 ตรวจเอกสาร → s2 ใบปะหน้า/เสนอผู้บริหาร → sf พัสดุส่งต่อฝ่ายการเงิน → s3 การเงินอนุมัติขอเบิกเงิน
   (sf ใช้สิทธิ์เดียวกับ s2 = financeCheque / เอกสารฝ่ายการเงินไม่มีขั้น sf / เอกสารเก่าที่ไม่มีฟิลด์ sf → normDoc() เติมให้ตอนอ่าน)
   สิทธิ์เจ้าหน้าที่: admins/{email}.permissions → financeCheck (ขั้น 1 ตรวจเอกสาร), financeCheque (ขั้น 2 ใบปะหน้า/เสนอผู้บริหาร), financeLoan (ขั้น 3 อนุมัติขอเบิกเงิน + ขั้น 4 สัญญายืมเงิน)
   ตั้งค่าได้ที่หน้า admin-role (กลุ่มบริหารงบประมาณ)
   ══════════════════════════════════════════════════════════════ */

/* ══════════════════════ CONSTANTS ══════════════════════ */
var DOC_TYPES = [
  { key: 'loan_trip',     label: 'ขอยืมเงินไปราชการ',              loan: true,  cat: 'loan'     },
  { key: 'loan_project',  label: 'ขอยืมเงินจัดทำโครงการ',          loan: true,  cat: 'loan'     },
  { key: 'claim_trip',    label: 'เบิกเงินไปราชการ',                              cat: 'claim'    },
  { key: 'claim_project', label: 'เบิกเงินจัดทำโครงการ',                          cat: 'claim'    },
  { key: 'clear_trip',    label: 'ล้างหนี้สัญญายืมเงินไปราชการ',    clear: true, cat: 'clear'    },
  { key: 'clear_project', label: 'ล้างหนี้สัญญายืมเงินจัดทำโครงการ', clear: true, cat: 'clear'    },
  { key: 'purchase',      label: 'ชุดเบิกจัดซื้อ/จัดจ้าง',                        cat: 'purchase' },
  { key: 'payroll',       label: 'ชุดเบิกเงินเดือนลูกจ้าง',                       cat: 'payroll'  }
];
/* หมวดหมู่เอกสาร (ใช้แยกสี/กลุ่มในหน้าเจ้าหน้าที่) — color = ชื่อชุดสีใน finance.css (.fd-cat-<color>) */
var DOC_CATS = {
  loan:     { label: 'ยืมเงิน',          full: 'ขอยืมเงิน (ไปราชการ / จัดทำโครงการ)',               color: 'sky',    icon: 'hand-coins'    },
  claim:    { label: 'เบิกเงิน',         full: 'เบิกเงิน (ไปราชการ / จัดทำโครงการ)',                color: 'green',  icon: 'receipt'       },
  clear:    { label: 'ล้างหนี้สัญญายืม',  full: 'ล้างหนี้สัญญายืมเงิน (ไปราชการ / จัดทำโครงการ)',    color: 'violet', icon: 'badge-check'   },
  purchase: { label: 'จัดซื้อ/จัดจ้าง',   full: 'ชุดเบิกจัดซื้อ/จัดจ้าง',                            color: 'amber',  icon: 'shopping-cart' },
  payroll:  { label: 'เงินเดือนลูกจ้าง',  full: 'ชุดเบิกเงินเดือนลูกจ้าง',                           color: 'ink',    icon: 'users'         }
};
var DOC_CAT_ORDER = ['loan', 'claim', 'clear', 'purchase', 'payroll'];
/* ฝ่ายที่รับผิดชอบเอกสาร: พัสดุ = ชุดเบิกจัดซื้อ/จัดจ้าง + ชุดเบิกเงินเดือนลูกจ้าง, ที่เหลือเป็นของการเงิน
   (ครูยังเลือกประเภทเอกสารจาก dropdown เดิม — ฝ่ายถูกกำหนดจากประเภทอัตโนมัติ ใช้แยกการแสดงผลในหน้าเจ้าหน้าที่) */
var DEPTS = {
  /* viewCats = หมวดที่แสดงในหน้าเจ้าหน้าที่ของฝ่ายนั้น: ฝ่ายการเงินเห็นเอกสารพัสดุด้วย แต่เฉพาะที่พัสดุ "ส่งต่อแล้ว" (ดู inView) */
  finance: { label: 'การเงิน', short: 'ฝ่ายการเงิน', icon: 'wallet',  cats: ['loan', 'claim', 'clear'], viewCats: ['loan', 'claim', 'clear', 'purchase', 'payroll'] },
  supply:  { label: 'พัสดุ',    short: 'ฝ่ายพัสดุ',   icon: 'package', cats: ['purchase', 'payroll'], viewCats: ['purchase', 'payroll'] }
};
var DEPT_ORDER = ['finance', 'supply'];
var DOC_CAT_OTHER = { label: 'อื่นๆ', color: 'ink', icon: 'file-text' };
var FUNDS = ['เงินอุดหนุนค่าจัดการเรียนการสอน', 'เงินบำรุงการศึกษา', 'เงินกิจกรรมพัฒนาผู้เรียน'];
var STEP_META = {
  s1: { name: 'ตรวจเอกสาร',                 short: 'ตรวจเอกสาร' },
  s2: { name: 'ทำใบปะหน้า/เสนอผู้บริหาร',    short: 'เสนอผู้บริหาร' },
  sf: { name: 'พัสดุส่งต่อเอกสารเบิกเงินให้ฝ่ายการเงิน', short: 'ส่งต่อการเงิน' },   /* เฉพาะเอกสารฝ่ายพัสดุ — คั่นระหว่าง s2 กับ s3 */
  s3: { name: 'อนุมัติเอกสารขอเบิกเงิน',      short: 'อนุมัติเบิกเงิน' },
  s4: { name: 'ติดตามสัญญายืมเงิน',           short: 'สัญญายืมเงิน' }   /* เฉพาะเอกสารยืมเงิน */
};
/* สถานะเริ่มต้น / สถานะเสร็จของแต่ละขั้น (ทุกขั้นมี 'revision' = ส่งกลับแก้ไข เพิ่มจากนี้) */
var STEP_INIT = { s1: 'processing', s2: 'waiting', sf: 'waiting', s3: 'waiting', s4: 'unpaid' };
var STEP_DONE = { s1: 'approved',   s2: 'approved', sf: 'forwarded', s3: 'approved', s4: 'paid' };
var ACTIONS = {
  's1:approve':  { title: 'อนุมัติเอกสาร',                    btn: 'ยืนยันอนุมัติ' },
  's1:revision': { title: 'ส่งกลับแก้ไข',                     btn: 'ส่งกลับแก้ไข', noteRequired: true },
  's1:resume':   { title: 'แก้ไขเรียบร้อย กลับไปกำลังดำเนินการ', btn: 'ยืนยัน' },
  's1:revert':   { title: 'ยกเลิกการอนุมัติ (ตรวจเอกสาร)',     btn: 'ยกเลิกการอนุมัติ' },
  's2:approve':  { title: 'อนุมัติใบปะหน้า — เสนอผู้บริหารแล้ว', btn: 'ยืนยัน' },
  's2:revision': { title: 'ส่งกลับแก้ไข (ใบปะหน้า/เสนอผู้บริหาร)', btn: 'ส่งกลับแก้ไข', noteRequired: true },
  's2:resume':   { title: 'แก้ไขเรียบร้อย กลับไปรอทำใบปะหน้า/เสนอผู้บริหาร', btn: 'ยืนยัน' },
  's2:revert':   { title: 'ยกเลิกการอนุมัติ (ใบปะหน้า/เสนอผู้บริหาร)', btn: 'ยกเลิกการอนุมัติ' },
  'sf:approve':  { title: 'ส่งต่อเอกสารเบิกเงินให้ฝ่ายการเงิน',   btn: 'ยืนยันส่งต่อ' },
  'sf:revert':   { title: 'ยกเลิกการส่งต่อฝ่ายการเงิน',          btn: 'ยกเลิกการส่งต่อ' },
  's3:approve':  { title: 'อนุมัติเอกสารขอเบิกเงิน',            btn: 'ยืนยันอนุมัติ' },
  's3:revision': { title: 'ส่งกลับแก้ไข (ขอเบิกเงิน)',          btn: 'ส่งกลับแก้ไข', noteRequired: true },
  's3:resume':   { title: 'แก้ไขเรียบร้อย กลับไปรออนุมัติขอเบิกเงิน', btn: 'ยืนยัน' },
  's3:revert':   { title: 'ยกเลิกการอนุมัติ (ขอเบิกเงิน)',      btn: 'ยกเลิกการอนุมัติ' },
  's4:revision': { title: 'ส่งกลับแก้ไข (สัญญายืมเงิน)',       btn: 'ส่งกลับแก้ไข', noteRequired: true },
  's4:resume':   { title: 'แก้ไขเรียบร้อย กลับไปค้างส่งใช้เงินยืม', btn: 'ยืนยัน' },
  's4:approve':  { title: 'ยืนยันชำระแล้ว (ปิดสัญญายืมเงิน)',   btn: 'ยืนยันชำระแล้ว', settle: true },
  's4:revert':   { title: 'ยกเลิกสถานะชำระแล้ว',               btn: 'ยกเลิกสถานะ' }
};
var DEFAULT_DUE_DAYS = 15;
/* ถูกส่งกลับที่ขั้นไหน → ผู้ส่งกด "ส่งใหม่อีกครั้ง" แล้วกลับไปสถานะรอตรวจของ "ขั้นเดิม" (ไม่ต้องเริ่มขั้น 1 ใหม่) */
var REV_BACK = { s1: 'processing', s2: 'waiting', sf: 'waiting', s3: 'waiting', s4: 'unpaid' };

/* ══════════════════════ STATE (ร่วม) ══════════════════════ */
var currentUser = null;
var myRoles = { sa: false, s1: false, s2: false, s3: false, dFin: false, dSup: false };
var allDocs = [];
var detailId = null;
var unsubDocs = null;

/* ══════════════════════ HELPERS ══════════════════════ */
function isStaff() { return myRoles.sa || myRoles.s1 || myRoles.s2 || myRoles.s3; }
/* ขั้น 4 (สัญญายืมเงิน) ใช้สิทธิ์เดียวกับขั้น 3 (financeLoan) · ขั้นส่งต่อ (sf) ใช้สิทธิ์เดียวกับขั้น 2 (financeCheque — เจ้าหน้าที่พัสดุที่ทำใบปะหน้า) */
function canStep(sk, d) {
  if (myRoles.sa) return true;
  if (!myRoles[sk === 's4' ? 's3' : (sk === 'sf' ? 's2' : sk)]) return false;
  /* สิทธิ์ฝ่าย: เอกสารพัสดุ s1/s2/sf = ฝ่ายพัสดุ · s3 (การเงินอนุมัติเบิกเงิน) และเอกสารการเงินทุกขั้น = ฝ่ายการเงิน */
  return !d || deptAllowed(deptKeyOf(d) === 'supply' && sk !== 's3' ? 'supply' : 'finance');
}
/* ฝ่ายที่ผู้ใช้คนนี้ทำงานได้ — ไม่ติ๊กฝ่ายเลย (บัญชีเดิม) = ทุกฝ่าย · ตรงกับ finDeptOn() ใน firestore.rules */
function deptAllowed(k) {
  if (myRoles.sa || (!myRoles.dFin && !myRoles.dSup)) return true;
  return k === 'supply' ? myRoles.dSup : myRoles.dFin;
}
function typeOf(key) {
  for (var i = 0; i < DOC_TYPES.length; i++) if (DOC_TYPES[i].key === key) return DOC_TYPES[i];
  return { key: key, label: key || '-' };
}
/* หมวดหมู่ของเอกสาร: คืน key ('loan' | 'claim' | ...) และข้อมูลสี/ไอคอน */
function catKeyOf(d) { return typeOf(d.type).cat || ''; }
function catOf(d) { return DOC_CATS[catKeyOf(d)] || DOC_CAT_OTHER; }
/* ชื่อเต็มของหมวด (ใช้เป็นหัวข้อกลุ่มในหน้าเจ้าหน้าที่) — ถ้าไม่มี full ใช้ label */
function catFull(c) { return (c && (c.full || c.label)) || ''; }
/* ฝ่ายของเอกสาร: 'supply' (พัสดุ) หรือ 'finance' (การเงิน — ค่าเริ่มต้นของทุกประเภทที่ไม่ใช่พัสดุ) */
function deptKeyOf(d) {
  var c = catKeyOf(d);
  return DEPTS.supply.cats.indexOf(c) > -1 ? 'supply' : 'finance';
}
function deptOf(d) { return DEPTS[deptKeyOf(d)]; }
/* ฝ่ายการเงิน: ตรวจเอกสาร → ใบปะหน้า/เสนอผู้บริหาร → อนุมัติขอเบิกเงิน | ล้างหนี้ = ตรวจเอกสารขั้นเดียว | ยืมเงิน = + ติดตามสัญญา (s4)
   ฝ่ายพัสดุ: ตรวจเอกสาร → ใบปะหน้า/เสนอผู้บริหาร → พัสดุส่งต่อฝ่ายการเงิน (sf) → การเงินอนุมัติขอเบิกเงิน */
function stepsOf(d) {
  var t = typeOf(d.type);
  if (t.clear) return ['s1'];
  if (t.loan) return ['s1', 's2', 's3', 's4'];
  return deptKeyOf(d) === 'supply' ? ['s1', 's2', 'sf', 's3'] : ['s1', 's2', 's3'];
}
/* เอกสารพัสดุที่ยังไม่มีฟิลด์ sf (สร้างก่อนมีขั้นส่งต่อ) → เติมให้ตอนอ่าน: ถ้าการเงินเริ่มดำเนินการ s3 แล้ว ถือว่าส่งต่อแล้ว ไม่งั้นรอพัสดุส่งต่อ */
function normDoc(d) {
  if (d && deptKeyOf(d) === 'supply' && !d.sf) d.sf = (d.s3 === 'approved' || d.s3 === 'revision') ? 'forwarded' : 'waiting';
  return d;
}
/* เอกสารนี้แสดงในมุมมองของฝ่ายไหน: ฝ่ายพัสดุเห็นเอกสารพัสดุทุกขั้น · ฝ่ายการเงินเห็นเอกสารการเงิน + เอกสารพัสดุที่พัสดุ "ส่งต่อแล้ว" */
function inView(d, view) {
  var own = deptKeyOf(d);
  return own === view || (view === 'finance' && own === 'supply' && d.sf === STEP_DONE.sf);
}
/* ขั้นนี้ "เปิดให้ทำ" = ยังไม่เสร็จและไม่ได้ถูกส่งกลับ (รองรับเอกสารเก่าที่ค่าสถานะต่างจากปัจจุบัน เช่น s3 = 'unpaid') */
function isOpen(d, sk) { return d[sk] !== STEP_DONE[sk] && d[sk] !== 'revision'; }
function prevDone(d, sk) {
  var st = stepsOf(d), i = st.indexOf(sk);
  return i < 1 || d[st[i - 1]] === STEP_DONE[st[i - 1]];
}
/* ขั้นที่กำลังถูกส่งกลับให้แก้ไข ('s1' | 's2' | 's3' | '' = ไม่มี) — เอกสารหนึ่งใบมีได้ขั้นเดียวเสมอ */
function revStepOf(d) {
  var st = stepsOf(d);
  for (var i = 0; i < st.length; i++) if (d[st[i]] === 'revision') return st[i];
  return '';
}
function toDate(ts) { return !ts ? null : (ts.toDate ? ts.toDate() : new Date(ts)); }
function fmtD(ts) {
  var d = toDate(ts);
  return d ? d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) : '-';
}
function fmtMoney(n) {
  return (Number(n) || 0).toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
function fmtDT(ts) {
  var d = toDate(ts); if (!d) return '-';
  return d.toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' +
    d.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.';
}
/* ขั้นปัจจุบันของเอกสาร (หนึ่งใบอยู่ได้ขั้นเดียว) + สี/ข้อความอธิบายที่ใช้ทั้งการ์ดสรุปและแบนเนอร์ใน modal */
var STAGE_META = {
  review:   { label: 'รอตรวจเอกสาร',     color: 'amber',  icon: 'search',         title: 'เจ้าหน้าที่กำลังตรวจเอกสาร',
              user: 'อย่าลืมนำเอกสารตัวจริงไปส่งที่{DEPT} เจ้าหน้าที่จะตรวจและอนุมัติหรือส่งกลับให้แก้ไข',
              staff: 'ตรวจเอกสารแล้วกด "อนุมัติเอกสาร" หรือ "ส่งกลับแก้ไข" ที่ขั้นที่ 1' },
  revision: { label: 'ส่งกลับแก้ไข',      color: 'violet', icon: 'undo-2',         title: 'ถูกส่งกลับให้แก้ไข',
              user: 'แก้ไขข้อมูลตามเหตุผลที่แจ้ง แล้วกด "ส่งใหม่อีกครั้ง" เพื่อให้เจ้าหน้าที่ตรวจต่อ',
              staff: 'รอผู้ส่งแก้ไขและส่งกลับมาใหม่ (หรือกด "แก้ไขแล้ว" แทนผู้ส่งในขั้นที่ถูกส่งกลับ)' },
  cover:    { label: 'รอเสนอผู้บริหาร',   color: 'sky',    icon: 'file-text',      title: 'ผ่านการตรวจเอกสารแล้ว รอทำใบปะหน้าและเสนอผู้บริหาร',
              user: 'ไม่ต้องทำอะไรเพิ่ม รอ{DEPT}ทำใบปะหน้าและเสนอผู้บริหาร',
              staff: 'ทำใบปะหน้าและเสนอผู้บริหารแล้วกด \"เสนอผู้บริหารแล้ว\" ที่ขั้นที่ 2' },
  forward:  { label: 'รอพัสดุส่งต่อการเงิน', color: 'indigo', icon: 'send',          title: 'เสนอผู้บริหารแล้ว รอพัสดุส่งต่อเอกสารเบิกเงินไปยังฝ่ายการเงิน',
              user: 'ไม่ต้องทำอะไรเพิ่ม รอ{DEPT}ส่งต่อเอกสารเบิกเงินไปยังฝ่ายการเงิน',
              staff: 'ส่งเอกสารเบิกเงินให้ฝ่ายการเงินแล้วกด \"ส่งต่อฝ่ายการเงินแล้ว\" ที่ขั้นที่ 3' },
  approve:  { label: 'รออนุมัติเบิก',      color: 'teal',   icon: 'banknote',       title: 'เสนอผู้บริหารแล้ว รออนุมัติเอกสารขอเบิกเงิน',
              user: 'ไม่ต้องทำอะไรเพิ่ม รอผู้บริหารอนุมัติและ{DEPT}ดำเนินการเบิกเงิน',
              staff: 'เมื่อผู้บริหารอนุมัติแล้วกด \"อนุมัติเอกสารขอเบิกเงิน\" ที่ขั้นที่ {N3}' },
  loan:     { label: 'ค้างส่งใช้เงินยืม',  color: 'ink',    icon: 'wallet',         title: 'ค้างส่งใช้เงินยืม',
              user: 'นำหลักฐานมาส่งใช้เงินยืมภายในวันครบกำหนด',
              staff: 'เมื่อผู้ยืมส่งใช้แล้วกด "ยืนยันชำระแล้ว" ที่ขั้นสุดท้าย' },
  late:     { label: 'เกินกำหนดส่งใช้',    color: 'red',    icon: 'triangle-alert', title: 'เกินกำหนดส่งใช้เงินยืม',
              user: 'เลยวันครบกำหนดส่งใช้แล้ว กรุณาติดต่อ{DEPT}โดยเร็ว',
              staff: 'เลยวันครบกำหนดส่งใช้ ควรติดตามผู้ยืม' },
  done:     { label: 'เสร็จสิ้น',          color: 'green',  icon: 'check-check',    title: 'ดำเนินการเสร็จสิ้น',
              user: 'เอกสารนี้ผ่านทุกขั้นตอนแล้ว', staff: 'เอกสารนี้ผ่านทุกขั้นตอนแล้ว' }
};
var STAGE_ORDER = ['review', 'revision', 'cover', 'forward', 'approve', 'loan', 'late', 'done'];
var STAGE_OF_STEP = { s1: 'review', s2: 'cover', sf: 'forward', s3: 'approve' };
function fdStage(d) {
  var st = stepsOf(d);
  for (var i = 0; i < st.length; i++) {
    var sk = st[i];
    if (d[sk] === 'revision') return 'revision';
    if (d[sk] !== STEP_DONE[sk]) return sk === 's4' ? (isOverdue(d) ? 'late' : 'loan') : STAGE_OF_STEP[sk];
  }
  return 'done';
}
function pad2(n) { return n < 10 ? '0' + n : '' + n; }
function dateInputVal(ts) {
  var d = toDate(ts); if (!d) return '';
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
function parseDateInput(v) {
  if (!v) return null;
  var p = v.split('-');
  return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
}
/* ปีงบประมาณไทย เริ่ม 1 ต.ค. */
function fiscalYearOf(date) {
  return (date.getMonth() >= 9 ? date.getFullYear() + 1 : date.getFullYear()) + 543;
}
function isOverdue(d) {
  if (!typeOf(d.type).loan || d.s4 === 'paid' || d.s3 !== 'approved' || !d.dueDate) return false;
  var t = new Date(); t.setHours(0, 0, 0, 0);
  return toDate(d.dueDate) < t;
}
function stepInfo(d, sk) {
  if (d[sk] === STEP_DONE[sk])  return { tone: 'done', label: sk === 's4' ? 'ชำระแล้ว' : (sk === 'sf' ? 'ส่งต่อแล้ว' : 'อนุมัติ') };
  if (!prevDone(d, sk))         return { tone: 'wait', label: 'รอขั้นก่อนหน้า' };
  if (d[sk] === 'revision')     return { tone: 'warn', label: 'รอผู้ส่งแก้ไข' };
  if (sk === 's4') return isOverdue(d) ? { tone: 'late', label: 'ค้างชำระ (เกินกำหนด)' } : { tone: 'active', label: 'ค้างชำระ' };
  if (sk === 'sf') return { tone: 'active', label: 'รอพัสดุส่งต่อ' };
  return { tone: 'active', label: 'กำลังดำเนินการ' };
}
function overallInfo(d) {
  var steps = stepsOf(d);
  for (var i = 0; i < steps.length; i++) {
    var inf = stepInfo(d, steps[i]);
    if (inf.tone !== 'done') return { tone: inf.tone, label: STEP_META[steps[i]].short + ': ' + inf.label };
  }
  return { tone: 'done', label: 'เสร็จสิ้น' };
}
function isMine(d) { return currentUser && d.uid === currentUser.uid; }
function lastHist(d, sk) {
  var h = d.history || [];
  for (var i = h.length - 1; i >= 0; i--) if (h[i].step === sk) return h[i];
  return null;
}
/* ปุ่มในรายละเอียด/ขั้นตอน → class กลางของระบบ (styles-new.css) */
var FD_BTN = {
  ok:     'btn-approve',
  warn:   'btn-primary amber btn-sm',
  plain:  'btn btn-ghost btn-sm',
  danger: 'btn-danger',
  edit:   'btn-secondary btn-sm'
};
/* กล่องข้อความว่าง/กำลังโหลด/ผิดพลาด ใช้ .empty-state กลาง */
function emptyHtml(msg) { return '<div class="card"><div class="empty-state">' + msg + '</div></div>'; }
function findDoc(id) { for (var i = 0; i < allDocs.length; i++) if (allDocs[i].id === id) return allDocs[i]; return null; }

/* โหลดสิทธิ์ของผู้ใช้คนนี้จาก admins/{email}.permissions (ครูทั่วไปไม่มี doc → ไม่มีสิทธิ์เจ้าหน้าที่) */
function loadFinRoles(user) {
  currentUser = user;
  var em = (user.email || '').toLowerCase();
  myRoles.sa = em === SUPERADMIN_EMAIL;
  return db.collection('admins').doc(em).get()
    .then(function(doc) {
      var p = doc.exists ? (doc.data().permissions || {}) : {};
      myRoles.s1 = !!p.financeCheck;
      myRoles.s2 = !!p.financeCheque;
      myRoles.s3 = !!p.financeLoan;
      myRoles.dFin = !!p.financeDeptFinance;
      myRoles.dSup = !!p.financeDeptSupply;
    })
    .catch(function(err) { console.warn('โหลดสิทธิ์เจ้าหน้าที่ไม่สำเร็จ', err); });
}
/* ฟัง financeDocs ตาม query ที่ส่งมา (หน้าครู = เฉพาะของตัวเอง, หน้าเจ้าหน้าที่ = ทั้งหมด) */
function listenDocs(queries, onChange) {
  if (unsubDocs) unsubDocs();
  /* รับได้หลาย query (เจ้าหน้าที่ที่จำกัดฝ่าย ต้องแยก query ให้ตรงกับ firestore.rules) → รวมผลโดยตัด id ซ้ำ */
  queries = Array.isArray(queries) ? queries : [queries];
  var parts = queries.map(function() { return []; }), unsubs = [];
  unsubDocs = function() { unsubs.forEach(function(u) { u(); }); };
  queries.forEach(function(q, qi) { unsubs.push(q.onSnapshot(function(snap) {
    parts[qi] = snap.docs;
    var seen = {}, merged = [];
    parts.forEach(function(p) { p.forEach(function(x) { if (!seen[x.id]) { seen[x.id] = 1; merged.push(x); } }); });
    allDocs = merged.map(function(x) { var d = x.data(); d.id = x.id; return normDoc(d); });
    allDocs.sort(function(a, b) {
      var ta = a.createdAt ? toDate(a.createdAt).getTime() : Date.now();
      var tb = b.createdAt ? toDate(b.createdAt).getTime() : Date.now();
      return tb - ta;
    });
    onChange();
    if (detailId) { var d = findDoc(detailId); if (d) renderDetail(d); else closeModal('detailModal'); }
  }, function(err) {
    console.error(err);
    var el = document.getElementById('fdList');
    if (el) el.innerHTML = emptyHtml('โหลดข้อมูลไม่สำเร็จ (' + esc2(err.code || err.message) + ')');
  })); });
}

/* ══════════════════════ RENDER (ร่วม) ══════════════════════ */
function scrollToTopContent() {
  var content = document.getElementById('pageContent');
  if (content) content.scrollTo({ top: 0, behavior: 'smooth' });
}
/* แถบสถานะกะทัดรัด: จุดต่อเส้นแทนแต่ละขั้น (เขียว=ผ่านแล้ว · ฟ้า=กำลังทำ · เหลือง=ส่งกลับ · แดง=เกินกำหนด · เทา=รอ) + ป้ายสถานะปัจจุบันป้ายเดียว
   เอกสารเสร็จสิ้นหรือมีขั้นเดียว (ล้างหนี้) แสดงเฉพาะป้าย — ชี้เมาส์ที่จุดเพื่อดูชื่อขั้น/สถานะ */
function stepperHtml(d) {
  var st = stepsOf(d), stage = fdStage(d), m = STAGE_META[stage];
  var pill = '<span class="fd-sp fd-cat-' + m.color + '">' + esc2(m.label) + '</span>';
  if (stage === 'done' || st.length < 2) return '<span class="fd-stepper">' + pill + '</span>';
  var dots = st.map(function(sk, i) {
    var inf = stepInfo(d, sk);
    return (i ? '<b class="fd-sl' + (stepInfo(d, st[i - 1]).tone === 'done' ? ' on' : '') + '"></b>' : '') +
      '<i class="fd-sd t-' + inf.tone + '" title="' + esc2(STEP_META[sk].name + ': ' + inf.label) + '"></i>';
  }).join('');
  return '<span class="fd-stepper"><span class="fd-sds">' + dots + '</span>' + pill + '</span>';
}
function rowHtml(d) {
  /* การ์ดกะทัดรัด 2 บรรทัดเสมอ: [ประเภท · หัวข้อ ........ ยอดเงิน] / [ผู้ส่ง · วันที่ ........ จุดสถานะ + ป้าย] */
  return '<div class="booking-card fd-row fd-tone-' + overallInfo(d).tone + '" onclick="openDetail(\'' + d.id + '\')">' +
    '<div class="fd-row-main">' +
      '<span class="fd-type">' + esc2(typeOf(d.type).label) + (d.contractNo ? ' · ' + esc2(d.contractNo) : '') + '</span>' +
      '<span class="fd-title">' + esc2(d.title) + '</span>' +
    '</div>' +
    '<div class="fd-amt">฿' + fmtMoney(d.amount) + '</div>' +
    '<div class="fd-meta"><span class="n">' + esc2(d.name) + '</span><time>· ' + fmtD(d.createdAt || new Date()) + '</time></div>' +
    '<div class="fd-chips">' + stepperHtml(d) + '</div>' +
  '</div>';
}


/* เปิดรายละเอียด — renderDetail(d) ประกาศแยกในแต่ละหน้า */
function openDetail(id) {
  var d = findDoc(id); if (!d) return;
  detailId = id; renderDetail(d); openModal('detailModal');
}
/* ส่วนเนื้อหาของ modal รายละเอียด: แบนเนอร์สถานะ (บอกว่าตอนนี้เป็นอย่างไร + ต้องทำอะไรต่อ) → ยอดเงิน/ข้อมูล → ขั้นตอน → ประวัติ
   acts       = ปุ่มยืนยันขั้นตอน (เฉพาะหน้าเจ้าหน้าที่, หน้าครูส่ง [])
   extraHtml  = ปุ่มเพิ่มเติมท้ายขั้นตอน (หน้าครู: แก้ไข/ลบ)
   bannerActs = ปุ่มในแบนเนอร์ (หน้าครู: ส่งใหม่อีกครั้ง / แก้ไขข้อมูล เมื่อถูกส่งกลับ)
   staffView  = true เมื่อเปิดจากหน้าเจ้าหน้าที่ (ใช้เลือกข้อความแนะนำ) */
function buildDetailHtml(d, acts, extraHtml, bannerActs, staffView) {
  var t = typeOf(d.type), loan = !!t.loan, cat = catOf(d);
  var stage = fdStage(d), sm = STAGE_META[stage];
  document.getElementById('detailTitle').textContent = t.label;
  document.getElementById('detailSub').textContent = d.title || '';
  var ico = document.querySelector('#detailModal .modal-title-icon');
  if (ico) {
    ico.className = 'modal-title-icon fd-cat-' + cat.color;
    ico.style.background = 'var(--cat-pale)';
    ico.innerHTML = '<i data-lucide="' + cat.icon + '" style="color:var(--cat);"></i>';
  }

  /* แบนเนอร์สถานะ */
  var reason = '', bannerTitle = sm.title;
  if (stage === 'revision') {
    var rs = revStepOf(d), rmeta = ACTIONS[rs + ':revision'];
    if (rs) bannerTitle += ' (ขั้นที่ ' + (stepsOf(d).indexOf(rs) + 1) + ' ' + STEP_META[rs].name + ')';
    var h1 = rmeta ? (d.history || []).slice().reverse().filter(function(h) { return h.step === rs && h.text === rmeta.title; })[0] : null;
    if (h1 && h1.note) reason = '<div class="fd-banner-reason"><span>เหตุผลที่ส่งกลับ</span>' + esc2(h1.note) + '</div>';
  }
  var banner = '<div class="fd-banner fd-cat-' + sm.color + '">' +
    '<div class="fd-banner-ico"><i data-lucide="' + sm.icon + '"></i></div>' +
    '<div class="fd-banner-body"><div class="fd-banner-t">' + esc2(bannerTitle) + '</div>' +
    '<div class="fd-banner-d">' + (staffView ? sm.staff : sm.user).replace(/\{DEPT\}/g, (stage === 'approve' ? DEPTS.finance : deptOf(d)).short).replace(/\{N3\}/g, stepsOf(d).indexOf('s3') + 1) + '</div>' + reason +
    (bannerActs ? '<div class="fd-banner-act">' + bannerActs + '</div>' : '') + '</div></div>';

  /* ยอดเงิน + ข้อมูลอื่น */
  var facts = [['ผู้ส่ง', d.name], ['ประเภทเงิน', d.fundType], ['วันที่ส่งข้อมูล', fmtD(d.createdAt || new Date())]];
  if (loan) {
    facts.push(['เลขที่สัญญา', d.contractNo || 'ยังไม่ออกเลข (ออกเมื่ออนุมัติ)'],
      ['วันที่ยืม', fmtD(d.loanDate)], ['ครบกำหนดส่งใช้', d.dueDate ? fmtD(d.dueDate) + (isOverdue(d) ? ' (เกินกำหนด)' : '') : 'รอเจ้าหน้าที่ระบุ (เมื่ออนุมัติเบิกเงิน/ออกเช็ค)']);
  }
  if (d.refContractNo) facts.push(['ล้างหนี้สัญญาเลขที่', d.refContractNo]);
  if (d.note) facts.push(['หมายเหตุ', d.note]);
  var summary = '<div class="fd-sum"><div class="fd-sum-amt"><span>จำนวนเงิน</span><b>฿' + fmtMoney(d.amount) + '</b></div>' +
    '<dl class="fd-facts">' + facts.map(function(f) { return '<div><dt>' + f[0] + '</dt><dd>' + esc2(f[1]) + '</dd></div>'; }).join('') + '</dl></div>';

  /* ขั้นตอน: การ์ดต่อขั้น สีตามสถานะ */
  var steps = stepsOf(d).map(function(sk, i) {
    var inf = stepInfo(d, sk), h = lastHist(d, sk);
    var sa = (acts || []).filter(function(a) { return a.sk === sk; });
    return '<li class="fd-sc t-' + inf.tone + '"><div class="fd-sc-dot">' + (inf.tone === 'done' ? '✓' : (i + 1)) + '</div><div class="fd-sc-body">' +
      '<div class="fd-sc-h"><span class="fd-sc-name">' + STEP_META[sk].name + '</span><span class="status-badge fd-status t-' + inf.tone + '">' + inf.label + '</span></div>' +
      (h ? '<div class="fd-sc-by">' + esc2(h.by) + ' · ' + fmtDT(h.at) + (h.note ? '<span class="fd-sc-note">“' + esc2(h.note) + '”</span>' : '') + '</div>' : '') +
      (sa.length ? '<div class="fd-actions">' + sa.map(function(a) {
        return '<button class="' + (FD_BTN[a.cls] || FD_BTN.ok) + '" onclick="openConfirm(\'' + d.id + '\',\'' + a.sk + '\',\'' + a.act + '\')">' + a.label + '</button>';
      }).join('') + '</div>' : '') +
    '</div></li>';
  }).join('');

  /* ประวัติ: ไทม์ไลน์ใหม่สุดอยู่บน พับเก็บได้ */
  function kind(txt) {
    if (/ส่งกลับ/.test(txt)) return 'warn';
    if (/ยกเลิก/.test(txt)) return 'late';
    if (/อนุมัติ|ชำระ|ส่งต่อ/.test(txt)) return 'done';
    return 'active';
  }
  var hs = (d.history || []).slice().reverse();
  var hist = hs.map(function(h) {
    return '<li class="k-' + kind(h.text || '') + '"><span class="fd-tl-dot"></span><div>' +
      '<div class="fd-tl-t">' + esc2(h.text) + '</div>' +
      '<div class="fd-tl-s">' + esc2(h.by) + ' · ' + fmtDT(h.at) + '</div>' +
      (h.note ? '<div class="fd-tl-n">' + esc2(h.note) + '</div>' : '') + '</div></li>';
  }).join('');

  document.getElementById('detailBody').innerHTML = banner + summary +
    '<div class="fd-h">ความคืบหน้า</div><ol class="fd-scs">' + steps + '</ol>' + (extraHtml || '') +
    '<details class="fd-histbox"><summary>ประวัติการดำเนินการ <span class="status-badge t-wait">' + hs.length + ' รายการ</span></summary>' +
    '<ol class="fd-tl">' + hist + '</ol></details>';
  if (window.lucide) lucide.createIcons();
}

function setupScrollTopButton() {
  var content = document.getElementById('pageContent');
  var btn = document.getElementById('scrollTopBtn');
  if (!content || !btn) return;
  content.addEventListener('scroll', function() { btn.classList.toggle('show', content.scrollTop > 300); });
}
