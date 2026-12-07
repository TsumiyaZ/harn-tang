# หารตังค์ (Harn-Tang)

เว็บแอปหารบิลและติดตามหนี้กับเพื่อนแบบ group-centric — สร้างกลุ่ม ถ่ายใบเสร็จให้ AI แยกรายการ หารค่าใช้จ่าย และเคลียร์ยอดผ่าน PromptPay
โปรเจกต์นี้เป็น **mock-up หรือ front-end demo** ทั้งหมด ยังไม่เชื่อมต่อฐานข้อมูล, AI API หรือ Google OAuth จริง

## เริ่มใช้งาน

```bash
npm install
npm run dev
```

เปิด http://localhost:3000 — หน้าแรกคือหน้าเข้าสู่ระบบ
กด **"ใช้บัญชีตัวอย่าง (ต้น / Ton)"** แล้วกดเข้าสู่ระบบเพื่อเข้าเดโมทันที

คำสั่งอื่น:

```bash
npm run build   # production build
npm run lint    # eslint
npx tsc --noEmit
```

## เส้นทางหลัก

| Route | หน้า |
| --- | --- |
| `/` | เข้าสู่ระบบ / สมัครสมาชิก (Email + mock Google) |
| `/groups` | หน้ารวมกลุ่ม, สร้างกลุ่ม, เข้าร่วมด้วยโค้ด/ลิงก์ |
| `/groups/[groupId]` | หน้ากลุ่ม: สรุปยอด, รายการบิล, เชิญเพื่อน, เพิ่มบิล |
| `/groups/[groupId]/add-bill` | สแกนใบเสร็จด้วย AI / กรอกเอง + 3 โหมดหาร + VAT/Service |
| `/bills/[billId]` | รายละเอียดบิลและส่วนแบ่งของแต่ละคน |
| `/debts` | Dashboard หนี้, กรองตามกลุ่ม, PromptPay QR, แนบสลิป, เคลียร์ยอด |
| `/profile` | โปรไฟล์และช่องทางรับเงิน (PromptPay/ธนาคาร) |
| `/join/[code]` | หน้าคำเชิญเข้าร่วมกลุ่มจากลิงก์ |

## รหัสกลุ่มสำหรับเดโม

| รหัส | กลุ่ม | สถานะของผู้ใช้เดโม |
| --- | --- | --- |
| `CMX66` | ทริปเชียงใหม่ 2569 | ยังไม่เป็นสมาชิก — ใช้ทดสอบ flow เข้าร่วมกลุ่ม |
| `HAIK66` | ทริปเขาใหญ่ | เป็นสมาชิกแล้ว |
| `MOOK66` | ตี้หมูกระทะหลังสอบ | เป็นสมาชิกแล้ว |
| `HOME66` | ค่าหอพัก & น้ำไฟ | เป็นสมาชิกแล้ว |

ลิงก์เชิญมีรูปแบบ `/join/<CODE>` และคัดลอกได้จากปุ่ม "เชิญเพื่อน" ในหน้ากลุ่ม

## ข้อมูลเดโมเริ่มต้น

- ผู้ใช้: ต้น (Ton) — `ton.k@example.com`
- หนี้เริ่มต้น: ติดบอส ฿320, มายด์ติดคุณ ฿1,240
- บิลตัวอย่างหลัก: ร้านหมูกระทะติดแอร์ ฿1,780 (AI scan, 4 คน)
- ช่องทางรับเงิน: พร้อมเพย์ `089-123-4567` / KBank `012-3-45678-9`

## โครงสร้างโค้ด

```
app/                    route files + globals.css + root layout
components/
  layout/               header, nav, shell, brand, skeleton
  providers/            AppProvider (mock state ทั้งแอป)
  ui/                   icon, button, form, modal, toast, avatar, QR ฯลฯ
features/
  auth/                 หน้า login/register
  groups/               groups hub, group workspace, dialogs, join page
  bills/                add-bill, bill detail, item editor
  debts/                debt dashboard + settle card
  profile/              profile & payment setup
lib/
  types.ts              domain types
  mock-data.ts          seed data ทั้งหมด
  finance.ts            สูตรหารบิล, net balance, settlement engine
  utils.ts              ตัวช่วยจัดรูปแบบเงิน/วันที่
```

สถานะ mock ทั้งหมดอยู่ใน `AppProvider` (client-side) จึงคงอยู่ข้ามการนำทางภายในแอป
แต่จะรีเซ็ตเมื่อรีเฟรชหน้า — กด "รีเซ็ตข้อมูลตัวอย่าง" ในหน้าโปรไฟล์เพื่อกลับค่าเริ่มต้นได้

## หมายเหตุ

- AI scan เป็นการจำลองขั้นตอนและสร้างรายการใบเสร็จตัวอย่าง
- QR ในหน้า settle/invite เป็นภาพ QR สำหรับเดโม ไม่ใช่ payload EMVCo จริง
- Google login และการแนบสลิปเป็น mock interaction
