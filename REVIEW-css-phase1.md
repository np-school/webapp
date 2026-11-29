# รายการตรวจด้วยตา — เฟส 1 (แก้ CSS variable ที่ไม่มีนิยาม)

ตัวแปรเหล่านี้ **เดิมไม่มีนิยาม จึงไม่มีผลเลย** (เบราว์เซอร์ข้ามบรรทัดนั้น) ตอนนี้ชี้ไป token จริง จึง **หน้าตาตรงนี้จะเปลี่ยนจากที่เห็นอยู่โดยตั้งใจ**
ค่าที่เลือกมาจากบริบทที่ใช้ (พื้นหลัง/ตัวหนังสือ/ขอบที่อยู่คู่กัน) ถ้าเฉดไหนไม่ถูกใจ แก้ที่คอลัมน์ "แก้เป็น" ได้ทั้งหมดผ่านการ replace `var(--ชื่อ)` เดียว

⚠️ = เป็นการเดาที่มั่นใจน้อยกว่า ควรดูเป็นพิเศษ


## foodcourt-admin.html

| ตัวแปรเดิม (ไม่มีนิยาม) | แก้เป็น | จำนวนจุด |
|---|---|---|
| `--green-lt`  | `--green-light` | 3 |
| `--red-lt`  | `--red-light` | 2 |
| `--slate-lt`  | `--bg-alt` | 2 |
| `--blue-lt`  | `--accent-tint` | 1 |

## foodcourt-admin.html, profile.html

| ตัวแปรเดิม (ไม่มีนิยาม) | แก้เป็น | จำนวนจุด |
|---|---|---|
| `--green-lt`  | `--green-light` | 1 |
| `--red-lt`  | `--red-light` | 1 |
| `--slate-lt`  | `--bg-alt` | 1 |

## guide.html

| ตัวแปรเดิม (ไม่มีนิยาม) | แก้เป็น | จำนวนจุด |
|---|---|---|
| `--indigo-light`  | `--c-violet-pale` | 17 |
| `--green-deep`  | `--c-green-deep` | 5 |

## index.html

| ตัวแปรเดิม (ไม่มีนิยาม) | แก้เป็น | จำนวนจุด |
|---|---|---|
| `--teal-dark` ⚠️ | `--c-green-deep` | 1 |
| `--blue-pale` ⚠️ | `--blue-mid` | 1 |
| `--rose-deep`  | `--c-red-deep` | 1 |

## ipad-lending.html

| ตัวแปรเดิม (ไม่มีนิยาม) | แก้เป็น | จำนวนจุด |
|---|---|---|
| `--green-deep`  | `--c-green-deep` | 2 |

## portfolio-admin.html

| ตัวแปรเดิม (ไม่มีนิยาม) | แก้เป็น | จำนวนจุด |
|---|---|---|
| `--indigo` ⚠️ | `--c-ink` | 7 |
| `--teal-dark` ⚠️ | `--c-green-deep` | 7 |
| `--green-deep`  | `--c-green-deep` | 3 |
| `--indigo-4` ⚠️ | `--c-ink` | 1 |
| `--blue-pale` ⚠️ | `--blue-mid` | 1 |
| `--rose-deep`  | `--c-red-deep` | 1 |
| `--yellow-light-2`  | `--yellow-light` | 1 |
| `--yellow-light-3`  | `--yellow-light` | 1 |
| `--orange-deep-3`  | `--amber-dark` | 1 |
| `--amber-2`  | `--amber` | 1 |
| `--green-dark-2`  | `--green-dark` | 1 |
| `--rose-light-2`  | `--red-light` | 1 |

## portfolio-teacher.html

| ตัวแปรเดิม (ไม่มีนิยาม) | แก้เป็น | จำนวนจุด |
|---|---|---|
| `--green-deep`  | `--c-green-deep` | 2 |
| `--blue-light-2`  | `--accent-tint` | 2 |
| `--blue-lt`  | `--accent-tint` | 1 |
| `--teal-dark` ⚠️ | `--c-green-deep` | 1 |
| `--rose-light-3`  | `--red-light` | 1 |

## profile.html

| ตัวแปรเดิม (ไม่มีนิยาม) | แก้เป็น | จำนวนจุด |
|---|---|---|
| `--green-deep`  | `--c-green-deep` | 4 |
| `--teal-dark` ⚠️ | `--c-green-deep` | 1 |

## repair-admin.html

| ตัวแปรเดิม (ไม่มีนิยาม) | แก้เป็น | จำนวนจุด |
|---|---|---|
| `--gray-light` ⚠️ | `--white` | 1 |

## repair-user.html

| ตัวแปรเดิม (ไม่มีนิยาม) | แก้เป็น | จำนวนจุด |
|---|---|---|
| `--gray-light` ⚠️ | `--white` | 1 |

## room-admin.html

| ตัวแปรเดิม (ไม่มีนิยาม) | แก้เป็น | จำนวนจุด |
|---|---|---|
| `--green-deep`  | `--c-green-deep` | 2 |

## room-request.html

| ตัวแปรเดิม (ไม่มีนิยาม) | แก้เป็น | จำนวนจุด |
|---|---|---|
| `--indigo-light`  | `--c-violet-pale` | 2 |
| `--indigo-pale`  | `--c-violet-tint` | 2 |
| `--blue-lt`  | `--accent-tint` | 1 |
| `--rose-light-4`  | `--red-light` | 1 |
| `--rose-light-5`  | `--red-mid` | 1 |
| `--rose-3` ⚠️ | `--red-dark` | 1 |
| `--amber-pale` ⚠️ | `--amber-mid` | 1 |

## ทุกหน้า (ตัวเลือกปีใน period picker)

| ตัวแปรเดิม (ไม่มีนิยาม) | แก้เป็น | จำนวนจุด |
|---|---|---|
| `--gray-light` ⚠️ | `--white` | 2 |

## เหตุผลของตัวที่เดา (⚠️)

- `--indigo`, `--indigo-4` → `--c-ink` : ใช้เป็นสีตัวหนังสือบนพื้น `--purple-light` (เทาอ่อน) ใน `portfolio-admin.js` (ป้ายกลุ่มบุคลากร, สถานะ) — เลือกสีเข้มที่อ่านง่ายบนพื้นนั้น
- `--teal-dark` → `--c-green-deep` : ใช้เป็นตัวหนังสือคู่กับพื้น `--role-budget-bg` (เขียวอ่อน) จึงเลือกเขียวเข้ม แทนที่จะเพิ่มสี teal เข้า palette
- `--blue-pale` → `--blue-mid` : ใช้เป็นสีจุดสถานะ default ของ timeline (`index.js`, `portfolio-admin.js`)
- `--gray-light` → `--white` : ใช้เป็นสีตัวหนังสือ "ตอนปุ่มถูกเลือก" บนพื้นเข้ม (ปุ่มเลือกปี/เดือน, ตัวกรองสถานะแจ้งซ่อม) ผลคือตัวหนังสือขาวบนพื้นเข้ม
- `--rose-3` → `--red-dark`, `--rose-light-5` → `--red-mid` : ปุ่มยกเลิกการจอง (`room-request.js`)
- `--amber-pale` → `--amber-mid` : ขอบป้าย "ภายนอก" ของห้อง (`room-request.js`)
