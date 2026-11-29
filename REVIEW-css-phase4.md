# เฟส 4 — ลด inline ที่ซ้ำด้วยคลาสกลาง: สิ่งที่ต้องตรวจด้วยตา

ผลรวม: inline static **3,070 → 2,332 จุด** (ลด 738) — แปลงด้วย `tools/inline2cls-v2.js` (รันซ้ำได้ ดู dry-run ก่อนเสมอ)

| ไฟล์ | ก่อน | หลัง | ลด |
|---|---:|---:|---:|
| `js/guide.js` | 244 | 151 | 93 |
| `portfolio-admin.html` | 291 | 217 | 74 |
| `index.html` | 283 | 212 | 71 |
| `room-admin.html` | 129 | 69 | 60 |
| `admin-role.html` | 190 | 136 | 54 |
| `portfolio-teacher.html` | 221 | 178 | 43 |
| `js/repair-admin.js` | 225 | 188 | 37 |
| `js/portfolio-admin.js` | 240 | 204 | 36 |
| `room-request.html` | 141 | 113 | 28 |
| `staff.html` | 108 | 81 | 27 |
| `js/foodcourt-admin.js` | 69 | 46 | 23 |
| `foodcourt-admin.html` | 55 | 36 | 19 |
| `js/ipad-lending.js` | 146 | 127 | 19 |
| `js/repair-user.js` | 57 | 41 | 16 |
| `js/room-admin.js` | 67 | 51 | 16 |
| `js/settings.js` | 50 | 34 | 16 |
| `profile.html` | 64 | 48 | 16 |
| `js/index.js` | 42 | 28 | 14 |
| `shared/common.js` | 57 | 43 | 14 |
| `js/portfolio-teacher.js` | 72 | 60 | 12 |
| `js/profile.js` | 58 | 46 | 12 |
| `ipad-lending.html` | 42 | 34 | 8 |
| `js/admin-role.js` | 60 | 52 | 8 |
| `js/room-request.js` | 44 | 38 | 6 |
| `js/finance-admin.js` | 23 | 19 | 4 |
| `js/staff.js` | 15 | 11 | 4 |
| `repair-admin.html` | 8 | 5 | 3 |
| `repair-user.html` | 13 | 11 | 2 |
| `settings.html` | 27 | 25 | 2 |
| `js/finance-user.js` | 8 | 7 | 1 |

## หลักที่ใช้ (ให้ผลเท่า inline เดิม)
- แปลงเฉพาะ style ที่ **ทุก declaration** มีคลาสรองรับ ไม่แปลงครึ่งๆ กลางๆ
- คลาสใหม่อยู่ท้าย `styles-new.css` → ชนะกฎคลาสเดียวที่ประกาศก่อนหน้า เหมือนที่ inline เคยชนะ
- **ข้าม** ถ้ามีกฎอื่นที่อาจชนะคลาสใหม่ (specificity สูงกว่า, กฎใน `finance.css`/`<style>` ของหน้า, `:hover`, ตัวเลือกแบบ ancestor เช่น `.modal-title-icon i`, `.data-table td`) — จุดเหล่านี้ยังเป็น inline
- **ข้าม**: `display:none`, หน่วย `pt`, element ที่ JS แตะ `.style`, และ HTML ที่ส่งเข้าหน้าต่างพิมพ์ (`shared/common.js` printReport*, `repair-admin.js` openPrintWindow, `room-admin.js` ส่วนรายงาน) เพราะหน้าต่างพิมพ์ไม่โหลด CSS กลาง
- ตรวจแล้ว: JS ทุกไฟล์ผ่าน `node --check`, ไม่มี tag ที่มี `class=` ซ้ำ, ไม่มี element ที่แปลงแล้วถูก JS เขียนทับ `className`, `check-css-vars` และ `check-css-guard` ผ่าน
- 🐛 ระหว่างทางตัวตรวจจับคอมเมนต์ที่ผมเขียนเองปิดผิด (มี `*` ตามด้วย `/` ในข้อความ) — แก้แล้ว

## ต้องเทียบ screenshot (ผมเปิดเบราว์เซอร์ไม่ได้)
- ทุกหน้าที่ถูกแก้ ที่ 375px และ 1280px — โดยเฉพาะ `index.html`, `guide.html` (ผ่าน `js/guide.js`), `portfolio-admin.html`, `room-admin.html`, `admin-role.html`
- ธีมเจ้าหน้าที่ (`body.theme-staff`): คลาส `.c-ink` / `.bg-ink-light` อ้าง `--ink*` ซึ่งนิยามไว้ทั้งสองธีมแล้ว
- ไอคอน Lucide ที่เป็น `ico-11/13/15/18` (เช่นในปุ่ม, หัว modal) ว่าขนาดเท่าเดิม
- หน้าต่างพิมพ์ของ repair/room ว่ายังหน้าตาเท่าเดิม (ไม่ได้แตะ)

## ที่ยังเหลือ (2,332 จุด)
- ~1,100 จุดเป็น style เฉพาะที่ใช้ครั้งเดียว — ควรย้ายเป็นคลาสของ component นั้นๆ (เช่น `fd-*`, `pf-*`) ทีละหน้า ไม่ใช่ utility
- ที่ถูกข้ามเพราะชนกับกฎ ancestor (`.modal-title-icon i` ฯลฯ): แก้ได้โดยย้ายขนาดไอคอนเข้ากฎ ancestor นั้นเอง แล้วลบ inline
- `display:none` (~100 จุด) ต้องไล่ดู JS ที่สลับ display ทีละจุด
