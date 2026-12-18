# หารตังค์ (Harn-Tang)

เว็บแอปพลิเคชันหารค่าใช้จ่ายและติดตามยอดหนี้กับเพื่อนแบบ **Group-Centric** — สร้างกลุ่ม ถ่ายรูปใบเสร็จให้ AI แยกรายการ หารค่าใช้จ่ายได้ยืดหยุ่น เคลียร์ยอดแยกตามบิลด้วย **Dynamic PromptPay QR** พร้อมระบบ **ตรวจสลิปโอนเงินอัตโนมัติ (Hybrid)**, **แจ้งเตือนในแอปแบบ Realtime**, **หน้าประวัติค่าใช้จ่ายรายเดือน**, และรองรับ **PWA (Add to Home Screen)** บน iOS / Android

---

## สถานะโปรเจกต์ปัจจุบัน

โปรเจกต์เชื่อมต่อระบบจริงครบทั้ง Frontend, Backend API, Database, Storage, Realtime, AI และ CI Tests แล้ว (ไม่ใช่ mock-up demo อีกต่อไป):

- **เข้าสู่ระบบด้วย Google OAuth จริง** พร้อมคุกกี้ Session แบบลงลายเซ็น HMAC-SHA256 (`ht_session`) และป้องกัน Route ด้วย `proxy.ts`
- **ฐานข้อมูล & Storage จริงบน Supabase** — ตารางทุกตัวเปิด Row Level Security (RLS) และเข้าถึงผ่าน `SECURITY DEFINER` RPCs ฝั่ง Server เท่านั้น พร้อมเก็บรูปกลุ่ม, รูปเหตุการณ์ในบิล, รูป QR รับเงิน และรูปสลิปใน Supabase Storage
- **ระบบ Realtime ทั้งแอป + In-App Notifications** — ฟังเหตุการณ์ผ่าน Supabase Realtime Broadcast (Per-user hashed topic) แจ้งเตือนสมาชิกเมื่อมีบิลใหม่ (ยกเว้นคนสร้างบิลเอง) และซิงก์ข้อมูลทั้งแอปอัตโนมัติโดยไม่ต้องรีเฟรชหน้า
- **สแกนใบเสร็จด้วย Gemini Vision AI** — สกัดรายการอาหาร ราคา จำนวน VAT และ Service Charge เป็น JSON อัตโนมัติ (อ้างอิงรุ่นโมเดลจาก `GEMINI_MODEL` ใน `.env`)
- **หารบิลยืดหยุ่น 3 โหมด** — หารเท่ากัน (ปัดเศษสตางค์ครบ), ระบุจำนวนเงินเอง, และหารตามรายการย่อย + แนบรูปเหตุการณ์ประกอบบิล
- **ยอดหนี้แยกตามรายบิล + Dynamic PromptPay QR** — แสดงรายการค้างชำระแยกแต่ละบิลชัดเจน ไม่นำบิลหลายใบมารวมกัน พร้อมสร้าง EMVCo PromptPay QR ที่ฝังยอดเงินอัตโนมัติ (รองรับเบอร์มือถือ 10 หลัก, เลขบัตรประชาชน 13 หลัก, e-Wallet 15 หลัก และดาวน์โหลดเป็น PNG)
- **ระบบตรวจสอบสลิปโอนเงินแบบ Hybrid 3 ชั้น** —
  1. **ขั้นที่ 0 (`jsQR` + `sharp`, ฟรี 100%):** สแกน Mini-QR ทั้งภาพและครอปมุมขวาล่าง → ทำ SHA-256 เช็กสลิปซ้ำในฐานข้อมูลทันที
  2. **ขั้นที่ 1 (Primary — CheckSlips API):** ตรวจสอบกับระบบธนาคาร (Timeout ≤ 8 วินาที), ปฏิเสธทันทีหากเป็นสลิปปลอม/ซ้ำ
  3. **ขั้นที่ 2 (Automatic Fallback — Gemini Vision AI):** สลับมาอ่านรายละเอียดสลิปอัตโนมัติหาก CheckSlips ไม่พร้อม/โควตาเต็ม/Timeout พร้อมเช็กยอดเงิน (±0.01 บาท), ชื่อ/เลขบัญชีผู้รับแบบยืดหยุ่น และเช็ก `trans_ref` ซ้ำระดับฐานข้อมูล
- **หน้าประวัติค่าใช้จ่าย (`/history`)** — กราฟแท่งแคปซูลสรุปยอดรายเดือน พ.ศ., เปรียบเทียบเปอร์เซ็นต์จากเดือนก่อน, ตัวกรองตามกลุ่ม และแถบสัดส่วนการใช้จ่ายตามกลุ่ม
- **UI/UX Responsive + Light / Dark Mode + PWA** — ออกแบบสไตล์ Ocean Blue Minimal รองรับทั้ง Desktop (Left Sidebar) และ Mobile (Top Navbar + Dropdown Menu ไม่มี Bottom Bar) และติดตั้งลงหน้าจอโฮมเป็นแอปได้บน iOS / Android
- **Automated Testing & CI (GitHub Actions)** — รัน `next typegen`, `tsc --noEmit`, `eslint`, **Unit Tests (Vitest)**, `next build`, และ **E2E Browser Tests (Playwright Chromium)** ทุกครั้งที่ push / PR

---

## Tech Stack

| หมวด | เทคโนโลยีที่ใช้ |
| --- | --- |
| **Framework** | Next.js 16.5 (App Router + Turbopack), React 19, TypeScript 5 |
| **Styling & Icons** | Tailwind CSS 4, Lucide React, Material Symbols |
| **Database & Realtime** | Supabase (PostgreSQL + RLS + RPCs + Storage + Realtime Broadcast) |
| **Authentication** | Google OAuth 2.0 + Signed HMAC-SHA256 `httpOnly` Session Cookie |
| **AI & Slip Verification** | Google Gemini Vision API, CheckSlips API, `jsQR`, `sharp` |
| **PromptPay QR** | EMVCo Thai PromptPay Payload Builder + `qrcode.react` |
| **Testing & CI** | Vitest (Unit Tests), Playwright (E2E Tests), GitHub Actions |

---

## เส้นทางหลักของแอป (Routes)

| Route | รายละเอียด |
| --- | --- |
| `/` | หน้าเข้าสู่ระบบด้วย Google OAuth |
| `/groups` | หน้ารวมกลุ่มของฉัน (2-column tiles), สร้างกลุ่มพร้อมอัปโหลดรูป, เข้าร่วมกลุ่มด้วยโค้ด/ลิงก์ |
| `/groups/[groupId]` | หน้ากลุ่ม: สรุปยอด, สมาชิก, รายการบิล, ลิงก์เชิญเพื่อน |
| `/groups/[groupId]/add-bill` | เพิ่มค่าใช้จ่าย (สแกนใบเสร็จด้วย AI / กรอกเอง) + 3 โหมดหาร + VAT/Service + รูปเหตุการณ์ |
| `/bills/[billId]` | รายละเอียดบิล, รูปเหตุการณ์เต็มใบ, ส่วนแบ่งแต่ละคน และสถานะชำระของบิลนั้น |
| `/history` | ประวัติค่าใช้จ่ายส่วนตัวพร้อมกราฟรายเดือนและตัวกรองตามกลุ่ม |
| `/debts` | ยอดหนี้แยกตามบิล, Modal ชำระหนี้พร้อม Dynamic PromptPay QR, ตรวจสลิป Hybrid และประวัติการโอน |
| `/profile` | โปรไฟล์ผู้ใช้, ตั้งค่า PromptPay / บัญชีธนาคาร / รูป QR สำรอง, สลับธีม |
| `/join/[code]` | หน้าพรีวิวและกดเข้าร่วมกลุ่มจากลิงก์เชิญ |
| `/manifest.webmanifest` | Web App Manifest สำหรับติดตั้ง PWA |

### API Endpoints หลัก

- `GET /api/auth/google`, `GET /api/auth/google/callback`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET /api/state` — โหลด snapshot ข้อมูลทั้งหมดของผู้ใช้พร้อม Realtime topic
- `POST /api/groups`, `POST /api/groups/join`, `GET /api/groups/preview`
- `POST /api/bills`, `POST /api/bills/scan`
- `POST /api/settlements/verify-slip`, `POST /api/settlements`
- `GET /api/notifications`, `PATCH /api/notifications`
- `PATCH /api/profile`, `POST /api/profile/qr`, `POST /api/uploads/image`

---

## การติดตั้งและรันบนเครื่อง (Local Setup)

### 1. ติดตั้ง Dependencies

```bash
npm install
```

### 2. ตั้งค่า Environment Variables

คัดลอกไฟล์ตัวอย่างเป็น `.env` แล้วใส่ค่าจริง (ห้าม commit `.env` ขึ้น Git):

```bash
cp .env.example .env
```

| ตัวแปร | จำเป็น | คำอธิบาย |
| --- | --- | --- |
| `GOOGLECLIENT_ID` | จำเป็น | Google OAuth Client ID |
| `GOOGLECLIENT_SECRET` | จำเป็น | Google OAuth Client Secret |
| `AUTH_SECRET` | จำเป็น | คีย์สุ่มสำหรับเซ็นคุกกี้ Session (`openssl rand -hex 32`) |
| `SUPABASE_URL` | จำเป็น | URL ของโปรเจกต์ Supabase |
| `SUPABASE_ANON_KEY` | จำเป็น | Publishable / Anon Key ของ Supabase |
| `PROFILE_SYNC_TOKEN` | จำเป็น | Shared RPC token ที่ตรงกับ `app_private.app_config` ใน Supabase |
| `GEMINI_API_KEY` | จำเป็น (สำหรับ AI) | Google Gemini API Key (ใช้สแกนใบเสร็จ + ตรวจสลิป Fallback) |
| `GEMINI_MODEL` | จำเป็น (สำหรับ AI) | ชื่อโมเดล Gemini (เช่น `gemini-2.5-flash`) |
| `CHECKSLIPS_API_KEY` | ไม่บังคับ | API Key ของ CheckSlips (หากไม่ใส่จะใช้ Gemini Vision AI อัตโนมัติ) |
| `CHECKSLIPS_API_URL` | ไม่บังคับ | ค่าเริ่มต้น `https://api.checkslips.com` |
| `CHECKSLIPS_TENANT_ID` | ไม่บังคับ | Tenant ID จากแดชบอร์ด CheckSlips (ต้องใช้คู่กับ `CHECKSLIPS_API_KEY`) |

### 3. รัน Database Migrations (Supabase)

รันไฟล์ SQL ตามลำดับในโฟลเดอร์ `supabase/migrations/`:

1. `20261208140000_payment_qr_storage.sql`
2. `20261218012000_group_and_bill_images.sql`
3. `20261218084000_notifications_and_realtime.sql`
4. `20261218093000_slip_verification.sql`

### 4. สตาร์ตเซิร์ฟเวอร์พัฒนา

```bash
npm run dev
```

เปิด http://localhost:3000

---

## การติดตั้งเป็นแอปบนมือถือ (PWA — Add to Home Screen)

- **iPhone / iPad (Safari):** เปิดเว็บ `หารตังค์` → กดปุ่ม **Share** (สี่เหลี่ยมลูกศรขึ้น) → เลือก **"เพิ่มไปยังหน้าจอโฮม" (Add to Home Screen)** → กด **เพิ่ม**
- **Android (Chrome):** เปิดเว็บ `หารตังค์` → กดเมนู `⋮` มุมขวาบน → เลือก **"ติดตั้งแอป" (Install app)** หรือ **"เพิ่มลงในหน้าจอหลัก"**

---

## คำสั่งตรวจสอบและทดสอบ (Testing & CI)

```bash
npx next typegen   # สร้าง route types
npx tsc --noEmit   # ตรวจ TypeScript
npm run lint       # ตรวจ ESLint
npm run test:unit  # รัน Unit Tests (Vitest)
npm run build      # ทดสอบ Production Build
npm run test:e2e   # รัน E2E Tests (Playwright Chromium — ต้อง build ก่อน)
```

> ใน GitHub Actions (`.github/workflows/ci.yml`) ระบบจะรันครบทั้ง Typecheck, Lint, Unit Tests, Build และ Playwright E2E Tests โดยจำลองการล็อกอินด้วยคุกกี้ `ht_session` ที่ลงลายเซ็น HMAC จริง ไม่ต้องพึ่ง Google Login จริงหรือฐานข้อมูล Production

---

## โครงสร้างโปรเจกต์

```text
app/
  api/                    Route Handlers (auth, state, groups, bills, settlements, notifications, profile, uploads)
  bills/[billId]/         หน้ารายละเอียดบิล
  debts/                  หน้ายอดหนี้แยกตามบิล & ชำระหนี้
  groups/                 หน้ารวมกลุ่ม, หน้ากลุ่ม และหน้าเพิ่มบิล
  history/                หน้าประวัติค่าใช้จ่ายรายเดือน
  join/[code]/            หน้าเข้าร่วมกลุ่มผ่านลิงก์เชิญ
  profile/                หน้าโปรไฟล์และช่องทางรับเงิน
  manifest.ts             Web App Manifest (PWA)
  icon.svg                Favicon หลักของแอป
components/
  layout/                 AppHeader, AppShell, DesktopSidebar, NavMenu, NotificationBell, Brand
  providers/              AppProvider (State + Supabase Realtime Broadcast)
  ui/                     Avatar, GroupAvatar, Button, Form, Modal, PromptPayQr, ThemeToggle, Toast
features/
  auth/                   หน้าเข้าสู่ระบบ Google OAuth
  bills/                  AddBillPage, BillDetailPage, ItemEditor
  debts/                  DebtsPage, SettleCard (Dynamic QR + Hybrid Slip Verifier)
  groups/                 GroupsPage, GroupPage, GroupCard, Create/Join Dialogs
  history/                HistoryPage (กราฟแท่งรายเดือน + ตัวกรองกลุ่ม)
  profile/                ProfilePage
lib/
  app-data.ts             Data mappers & Supabase RPC wrappers
  auth.ts / session.ts    Google OAuth & HMAC-SHA256 session cookie
  finance.ts              สูตรหารบิล, billDebts, settlement builders
  promptpay.ts            EMVCo Thai PromptPay QR payload generator
  receipt-scan.ts         Gemini Vision AI receipt scanner
  slip-verifier.ts        Hybrid Slip Verification Pipeline (jsQR -> CheckSlips -> Vision AI)
  supabase.ts             Server RPC client
  supabase-browser.ts     Client Realtime broadcast singleton
  supabase-storage.ts     Supabase Storage upload helpers
public/
  apple-touch-icon.png    iOS Home Screen icon (180x180)
  icons/                  PWA icons (192x192, 512x512, maskable 512x512)
supabase/migrations/      SQL migrations ทั้งหมด
tests/
  unit/                   Vitest unit tests (finance, promptpay, auth, slip-verifier)
  e2e/                    Playwright E2E tests (Desktop & Mobile flows)
```
