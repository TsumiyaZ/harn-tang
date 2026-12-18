import { expect, test } from "@playwright/test";
import {
  TINY_PNG_BUFFER,
  createMockSnapshot,
  installApiMocks,
  loginAsTestUser,
  type SlipMockController,
} from "./helpers";

test.describe("Harn-Tang E2E flows", () => {
  test("unauthenticated visitors are redirected to Google login screen", async ({
    page,
  }) => {
    await page.goto("/groups");
    await expect(page).toHaveURL(/\/\?next=%2Fgroups/);
    await expect(
      page.getByRole("link", { name: /Google/i }),
    ).toBeVisible();

    await page.goto("/history");
    await expect(page).toHaveURL(/\/\?next=%2Fhistory/);
  });

  test("authenticated user navigates groups, expense history, and bill detail", async ({
    context,
    page,
  }) => {
    const snapshot = createMockSnapshot();
    await loginAsTestUser(context);
    await installApiMocks(page, snapshot);

    await page.goto("/groups");
    await expect(
      page.getByRole("heading", { name: "สวัสดี ต้น" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /ชาบูวันศุกร์/ }).first(),
    ).toBeVisible();

    // Navigate to expense history via desktop sidebar
    await page
      .getByRole("navigation", { name: "เมนูหลัก" })
      .getByRole("link", { name: "ประวัติค่าใช้จ่าย" })
      .click();

    await expect(page).toHaveURL(/\/history$/);
    await expect(
      page.getByRole("heading", { name: "ประวัติค่าใช้จ่าย" }),
    ).toBeVisible();
    await expect(page.getByText("รวม ฿650")).toBeVisible();

    // Click bill row to inspect bill detail page
    await page.getByRole("link", { name: /ชาบูหม้อไฟ/ }).click();
    await expect(page).toHaveURL(/\/bills\/b-shabu-1$/);
    await expect(
      page.getByRole("heading", { name: "รายละเอียดบิล" }),
    ).toBeVisible();
    await expect(page.getByText("฿1,300", { exact: true })).toBeVisible();
  });

  test("desktop notification bell opens popover and marks all notifications read", async ({
    context,
    page,
  }) => {
    const snapshot = createMockSnapshot();
    await loginAsTestUser(context);
    await installApiMocks(page, snapshot);

    await page.goto("/groups");

    const bell = page.getByRole("button", {
      name: /การแจ้งเตือน \(ยังไม่ได้อ่าน 1 รายการ\)/,
    });
    await expect(bell).toBeVisible();
    await bell.click();

    const dialog = page.getByRole("dialog", { name: "การแจ้งเตือน" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/ชาบูหม้อไฟ/)).toBeVisible();

    await dialog.getByRole("button", { name: "อ่านทั้งหมดแล้ว" }).click();
    await expect(
      dialog.getByRole("button", { name: "อ่านทั้งหมดแล้ว" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "การแจ้งเตือน", exact: true }),
    ).toBeVisible();
  });

  test("settle up lists bills separately, handles duplicate slip block, and clears only the settled bill", async ({
    context,
    page,
  }) => {
    const snapshot = createMockSnapshot();
    // Add a second separate bill to the same friend (ฟ้า) to ensure bills are NOT merged.
    snapshot.bills.push({
      id: "b-water-2",
      groupId: "g-shabu",
      title: "ค่าน้ำดื่ม",
      icon: "local_bar",
      paidById: "user-fah",
      createdAt: "2026-12-18T02:05:00.000Z",
      items: [],
      splitMode: "equal",
      participantIds: ["user-ton", "user-fah"],
      vatPercent: 0,
      servicePercent: 0,
      subtotal: 20,
      vatAmount: 0,
      serviceAmount: 0,
      total: 20,
      shares: { "user-ton": 10, "user-fah": 10 },
      source: "manual",
    });
    snapshot.ledger.push({
      id: "l-2",
      groupId: "g-shabu",
      fromId: "user-ton",
      toId: "user-fah",
      amount: 10,
      kind: "bill",
      billId: "b-water-2",
      hasSlip: false,
      createdAt: "2026-12-18T02:05:00.000Z",
    });

    const slipController: SlipMockController = {
      mode: "duplicate",
      method: "checkslips",
    };

    await loginAsTestUser(context);
    await installApiMocks(page, snapshot, slipController);

    await page.goto("/debts");
    await expect(
      page.getByRole("heading", { name: "ยอดหนี้และการเคลียร์ยอด" }),
    ).toBeVisible();
    await expect(page.getByText("2 บิล", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /ชาบูหม้อไฟ/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /ค่าน้ำดื่ม/ })).toBeVisible();

    // Open Settle Up modal specifically for ชาบูหม้อไฟ (฿650)
    await page.getByRole("button", { name: /ชาบูหม้อไฟ/ }).click();
    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible();
    await expect(modal.getByText("THAI QR · PromptPay")).toBeVisible();

    // 1) Duplicate slip must be blocked from confirming
    await modal.locator("#slip-upload").setInputFiles({
      name: "dup-slip.png",
      mimeType: "image/png",
      buffer: TINY_PNG_BUFFER,
    });

    await expect(
      modal.getByText("สลิปนี้ถูกใช้งานไปแล้ว").first(),
    ).toBeVisible();
    await expect(
      modal.getByRole("button", { name: "ยืนยันการจ่ายหนี้" }),
    ).toBeDisabled();

    // 2) Replace with verified CheckSlips slip and confirm settlement for ชาบูหม้อไฟ
    slipController.mode = "verified";
    await modal.locator("#slip-upload").setInputFiles({
      name: "valid-slip.png",
      mimeType: "image/png",
      buffer: TINY_PNG_BUFFER,
    });

    await expect(modal.getByText("ตรวจสอบสลิปผ่านแล้ว")).toBeVisible();
    await expect(modal.getByText("CheckSlips")).toBeVisible();

    const confirmBtn = modal.getByRole("button", { name: "ยืนยันการจ่ายหนี้" });
    await expect(confirmBtn).toBeEnabled();
    await confirmBtn.click();

    await expect(modal).toHaveCount(0);
    // Only ชาบูหม้อไฟ is cleared; ค่าน้ำดื่ม (฿10) remains listed as 1 bill.
    await expect(page.getByText("1 บิล", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /ค่าน้ำดื่ม/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /ชาบูหม้อไฟ/ })).toHaveCount(0);
    await expect(page.getByText("ยืนยันสลิปแล้ว")).toBeVisible();
  });

  test("mobile viewport uses top navbar dropdown without bottom bar and shows bottom-sheet notifications", async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const snapshot = createMockSnapshot();
    await loginAsTestUser(context);
    await installApiMocks(page, snapshot);

    await page.goto("/groups");
    await expect(
      page.getByRole("heading", { name: "สวัสดี ต้น" }),
    ).toBeVisible();

    // Open mobile notification bottom sheet
    await page
      .getByRole("button", { name: /การแจ้งเตือน/ })
      .click();
    await expect(
      page.getByRole("dialog", { name: "การแจ้งเตือน" }),
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("dialog", { name: "การแจ้งเตือน" }),
    ).toHaveCount(0);

    // Open top-right hamburger dropdown menu and navigate to History
    await page.getByRole("button", { name: "เปิดเมนู" }).click();
    const menu = page.getByRole("menu", { name: "เมนูนำทาง" });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: "หน้าหลัก" })).toBeVisible();
    await expect(
      menu.getByRole("menuitem", { name: "ออกจากระบบ" }),
    ).toBeVisible();

    await menu.getByRole("menuitem", { name: "ประวัติค่าใช้จ่าย" }).click();
    await expect(page).toHaveURL(/\/history$/);
    await expect(
      page.getByRole("heading", { name: "ประวัติค่าใช้จ่าย" }),
    ).toBeVisible();
  });

  test("serves PWA web manifest and app icons publicly without auth redirect", async ({
    request,
  }) => {
    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    const manifest = (await manifestRes.json()) as {
      short_name?: string;
      display?: string;
      icons?: Array<{ src: string }>;
    };
    expect(manifest.short_name).toBe("หารตังค์");
    expect(manifest.display).toBe("standalone");
    expect(manifest.icons?.length).toBeGreaterThanOrEqual(3);

    const icon192 = await request.get("/icons/icon-192.png");
    expect(icon192.status()).toBe(200);
    expect(icon192.headers()["content-type"]).toContain("image/png");

    const appleIcon = await request.get("/apple-touch-icon.png");
    expect(appleIcon.status()).toBe(200);
    expect(appleIcon.headers()["content-type"]).toContain("image/png");
  });
});

