# เฟส 2–3 + ระบบกัน CSS รก — สิ่งที่ต้องตรวจด้วยตา

## ⚠️ เปลี่ยนหน้าตาโดยตั้งใจ (บั๊กเดิม)
คอมเมนต์ใน `styles-new.css` มี `--navbar-*` ตามด้วยสแลช ปิดคอมเมนต์ก่อนเวลา แล้วเบราว์เซอร์กลืน `--c-green-pale: #f0fdf4;` ทิ้งเงียบๆ
แก้แล้ว ผลคือ `--green-light` (57 จุด), `--role-academic-bg` (37), `--role-budget-bg` (14), `--status-success-bg` (3) จะกลายเป็นเขียวอ่อนตามที่ออกแบบ
ดู: ป้ายสถานะ "สำเร็จ", แถวบทบาทใน admin-role, พื้นหลังเขียวอ่อนใน foodcourt/profile

## ทำแล้ว
- เฟส 2: token scale (`--r-*`, `--fs-*`, `--ico-*`), `--ink*` + alias `--purple*` (นิยามทั้ง `:root` และ `body.theme-staff`), `--r-md2/--r-lg2` สำหรับ 10px/14px (รวมค่าได้ด้วยการแก้บรรทัดเดียว)
- เฟส 3: inline → คลาสใน HTML ลดลง 368 จุด ใน 16 หน้า (profile.html ไม่มีจุดที่ตรงรูปแบบ), เพิ่ม 26 คลาสท้าย `styles-new.css`
  รวม block "Access Denied" ที่ซ้ำ 13 หน้าเป็น `.access-denied`, `.access-denied-badge`, `.access-denied-ico`, `.btn-link-accent` (ข้ามหน้า portfolio-admin 1 จุดที่ถูกกฎ `body > * {display:none!important}` ชน)
- `page-template.html` สะอาด: เหลือ inline เดียวคือ `#myApp` ที่ต้องคงไว้ (`buildPage()` เปิดด้วย `removeProperty('display')`) กำกับ `data-inline-ok`
- ระบบกัน: `tools/check-css-guard.js`, `tools/style-baseline.json`, `.github/workflows/css-guard.yml`, `tools/install-hooks.sh`, หัวข้อ "วิธีเขียน CSS" ใน `CLAUDE.md`

## ตัวตรวจทำอะไร / ไม่ทำอะไร
ตรวจ: (1) inline style แบบ static ใน HTML + JS ห้ามเพิ่มจาก baseline (3,070 จุด = HTML 1,590 + JS 1,480) (2) คลาส utility ของเราที่ใช้แต่ไม่มีนิยาม (3) คอมเมนต์ CSS ที่ถูกปิดก่อนเวลา (ทดสอบแล้วว่าจับบั๊กเดิมของ styles-new.css ได้ที่บรรทัด 95)
ไม่ตรวจ: hex ตรงๆ ใน CSS/HTML, ค่า px ดิบนอก token, `style.xxx = ...` ที่ JS ตั้งตรงๆ, JS ที่ต่อ string แล้ว style เกิดตอนรัน
ข้อจำกัด: pre-commit hook ข้ามได้ด้วย `--no-verify` และไม่ติดไปกับ clone ใหม่ — ตัวที่เชื่อถือได้คือ GitHub Actions (css-guard.yml)
ข้อควรระวัง: ถ้า baseline ลดลง ตัวตรวจจะแจ้งแต่ไม่ fail ต้องรัน `--update` เองถึงจะล็อกค่าใหม่ ถ้าลืม ช่วงนั้นจะเพิ่มกลับได้ถึงค่าเดิม

## ยังไม่ได้ทำโดยตั้งใจ
- `display:none` inline (~48 จุด) — JS บางจุดสลับด้วย `removeProperty`/`''` ต้องไล่ทีละจุด
- ไอคอน 11/13/15px (~34 จุด) — ไม่ตรง scale เลือกว่าปัดเป็นค่าไหน
- JS ที่สร้าง HTML (1,480 จุด) — ยังไม่แปลง ตัวตรวจแค่กันไม่ให้เพิ่ม
- `tools/inline2cls.js` (ตัวแปลง) ไม่ได้อยู่ใน bundle เพราะต้องติดตั้ง npm package (htmlparser2, css-select, postcss) ซึ่งโปรเจกต์ไม่มี ถ้าต้องการให้บอก

## ต้องเทียบ screenshot (ผมเปิดเบราว์เซอร์ไม่ได้)
- ทุกหน้าที่ถูกแก้ HTML (16 หน้า) — เทียบก่อน-หลัง ที่ 375px และ 1280px
- ธีมเจ้าหน้าที่ (`body.theme-staff`) เพราะแก้ token ใน block นี้
- หน้าจอ "ไม่มีสิทธิ์" ของ requireAdmin (บัญชีที่ไม่ใช่ admin เปิดหน้า admin) — เปลี่ยนจาก inline เป็นคลาส และ JS สั่ง `display:flex` ทับ
