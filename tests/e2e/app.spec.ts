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
    await expect(page.getByText("ยังไม่จ่าย", { exact: true })).toBeVisible();
    await expect(page.getByText("ผู้สำรองจ่าย", { exact: true })).toBeVisible();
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

    // 3) Click "ดูสลิป" in settlement history to inspect the stored slip image
    await page.getByRole("button", { name: "ดูสลิป" }).click();
    const slipModal = page.getByRole("dialog");
    await expect(slipModal).toBeVisible();
    await expect(
      slipModal.getByRole("heading", { name: "สลิปการโอนเงิน" }),
    ).toBeVisible();
    await expect(slipModal.locator("img")).toBeVisible();
    await slipModal.getByRole("button", { name: "ปิด", exact: true }).last().click();
    await expect(slipModal).toHaveCount(0);
  });

  test("only bill payer can edit (never delete) a bill, and user can edit or leave a group", async ({
    context,
    page,
  }) => {
    const snapshot = createMockSnapshot();
    // Add a bill paid by ต้น himself so we can verify payer edit vs non-payer lock
    snapshot.bills.push({
      id: "b-ton-own",
      groupId: "g-shabu",
      title: "ค่าขนม",
      icon: "restaurant",
      paidById: "user-ton",
      createdAt: "2026-12-18T02:10:00.000Z",
      items: [],
      splitMode: "equal",
      participantIds: ["user-ton", "user-fah"],
      vatPercent: 0,
      servicePercent: 0,
      subtotal: 200,
      vatAmount: 0,
      serviceAmount: 0,
      total: 200,
      shares: { "user-ton": 100, "user-fah": 100 },
      source: "manual",
    });

    await loginAsTestUser(context);
    await installApiMocks(page, snapshot);

    // 1) Viewing another member's bill (paid by ฟ้า): neither Edit nor Delete is available
    await page.goto("/bills/b-shabu-1");
    await expect(
      page.getByRole("heading", { name: "ชาบูหม้อไฟ" }),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "แก้ไขบิล" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "ลบบิล" })).toHaveCount(0);

    // Direct visit to edit someone else's bill is blocked
    await page.goto("/bills/b-shabu-1/edit");
    await expect(
      page.getByRole("heading", { name: "ไม่มีสิทธิ์แก้ไขบิลนี้" }),
    ).toBeVisible();

    // 2) Viewing own bill (paid by ต้น): can Edit, cannot Delete
    await page.goto("/bills/b-ton-own");
    await expect(page.getByRole("heading", { name: "ค่าขนม" })).toBeVisible();
    await expect(page.getByRole("button", { name: "ลบบิล" })).toHaveCount(0);

    await page.getByRole("button", { name: "แก้ไขบิล" }).first().click();
    await expect(page).toHaveURL(/\/bills\/b-ton-own\/edit$/);

    await page.locator("#bill-title").fill("ค่าขนม (แก้ยอด)");
    await page.locator("#bill-amount").fill("300");
    await page.getByRole("button", { name: "บันทึกการแก้ไข" }).first().click();

    await expect(page).toHaveURL(/\/bills\/b-ton-own$/);
    await expect(
      page.getByRole("heading", { name: "ค่าขนม (แก้ยอด)" }),
    ).toBeVisible();
    await expect(
      page.getByRole("main").getByText("฿300", { exact: true }),
    ).toBeVisible();

    // 3) View group members dialog, edit group name via Group Settings, verify leave is blocked while unpaid
    await page.goto("/groups/g-shabu");
    await page
      .getByRole("button", { name: /ดูรายชื่อสมาชิกทั้งหมด/ })
      .click();
    const membersModal = page.getByRole("dialog");
    await expect(
      membersModal.getByRole("heading", { name: "สมาชิกในกลุ่ม (2)" }),
    ).toBeVisible();
    await expect(membersModal.getByText("ต้น", { exact: true })).toBeVisible();
    await expect(membersModal.getByText("ฟ้า", { exact: true })).toBeVisible();
    await membersModal.getByRole("button", { name: "ปิด" }).click();
    await expect(membersModal).toHaveCount(0);

    await page.getByRole("button", { name: "ตั้งค่ากลุ่ม" }).click();
    const settingsModal = page.getByRole("dialog");
    await expect(settingsModal).toBeVisible();

    await settingsModal.locator("#edit-group-name").fill("ชาบูแก๊งเดิม");
    await settingsModal.getByRole("button", { name: "บันทึก" }).click();
    await expect(settingsModal).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "ชาบูแก๊งเดิม" }),
    ).toBeVisible();

    await page.getByRole("button", { name: "ตั้งค่ากลุ่ม" }).click();
    const leaveModal = page.getByRole("dialog");
    await leaveModal.getByRole("button", { name: "ออกจากกลุ่ม" }).click();
    await leaveModal.getByRole("button", { name: "ยืนยันออก" }).click();
    await expect(
      page.getByText("ยังมีบิลค้างชำระในกลุ่มนี้ เคลียร์ยอดก่อนออกจากกลุ่ม"),
    ).toBeVisible();
    await leaveModal.getByRole("button", { name: "ปิด" }).click();
    await expect(leaveModal).toHaveCount(0);

    // 4) Once all group debts are cleared, leaving the group succeeds cleanly
    snapshot.ledger = [];
    await page.goto("/groups/g-shabu");
    await page.getByRole("button", { name: "ตั้งค่ากลุ่ม" }).click();
    const finalLeaveModal = page.getByRole("dialog");
    await finalLeaveModal.getByRole("button", { name: "ออกจากกลุ่ม" }).click();
    await finalLeaveModal.getByRole("button", { name: "ยืนยันออก" }).click();

    await expect(page).toHaveURL(/\/groups$/);
    await expect(
      page.getByRole("main").getByText("ชาบูแก๊งเดิม"),
    ).toHaveCount(0);
  });

  test("mobile viewport uses left slide-over drawer, top-right profile menu, and bottom-sheet notifications", async ({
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

    // Pull-to-refresh at top of page triggers silent /api/state refresh and shows completion pill
    const stateRefreshPromise = page.waitForRequest(
      (req) => req.url().endsWith("/api/state") && req.method() === "GET",
    );
    await page.evaluate(() => {
      const target = document.querySelector("main") ?? document.body;
      const makeTouch = (y: number) =>
        new Touch({
          identifier: 1,
          target,
          clientX: 195,
          clientY: y,
          pageX: 195,
          pageY: y,
        });
      target.dispatchEvent(
        new TouchEvent("touchstart", {
          bubbles: true,
          cancelable: true,
          touches: [makeTouch(120)],
          targetTouches: [makeTouch(120)],
          changedTouches: [makeTouch(120)],
        }),
      );
      target.dispatchEvent(
        new TouchEvent("touchmove", {
          bubbles: true,
          cancelable: true,
          touches: [makeTouch(360)],
          targetTouches: [makeTouch(360)],
          changedTouches: [makeTouch(360)],
        }),
      );
      target.dispatchEvent(
        new TouchEvent("touchend", {
          bubbles: true,
          cancelable: true,
          touches: [],
          targetTouches: [],
          changedTouches: [makeTouch(360)],
        }),
      );
    });
    await stateRefreshPromise;
    await expect(page.getByText("อัปเดตแล้ว")).toBeVisible();
    await expect(page.getByText("อัปเดตแล้ว")).toHaveCount(0, { timeout: 3000 });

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

    // Open left slide-over drawer menu and navigate to History
    await page.getByRole("button", { name: "เปิดเมนู" }).click();
    const menu = page.getByRole("menu", { name: "เมนูนำทาง" });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: "หน้าหลัก" })).toBeVisible();
    await expect(menu.getByRole("menuitem", { name: "ยอดหนี้" })).toBeVisible();

    await menu.getByRole("menuitem", { name: "ประวัติค่าใช้จ่าย" }).click();
    await expect(page).toHaveURL(/\/history$/);
    await expect(
      page.getByRole("heading", { name: "ประวัติค่าใช้จ่าย" }),
    ).toBeVisible();

    // Open far-right profile avatar menu, verify user details, and open Profile page
    await page.getByRole("button", { name: "โปรไฟล์ของฉัน" }).click();
    const profileMenu = page.getByRole("menu", { name: "เมนูโปรไฟล์" });
    await expect(profileMenu).toBeVisible();
    await expect(profileMenu.getByText("ต้น", { exact: true })).toBeVisible();
    await expect(profileMenu.getByText("ton@harn-tang.test")).toBeVisible();
    await profileMenu.getByRole("menuitem", { name: "ข้อมูลส่วนตัว" }).click();
    await expect(page).toHaveURL(/\/profile$/);

    // Clicking logout from the profile menu opens a confirmation modal
    await page.getByRole("button", { name: "โปรไฟล์ของฉัน" }).click();
    await page
      .getByRole("menu", { name: "เมนูโปรไฟล์" })
      .getByRole("menuitem", { name: "ออกจากระบบ" })
      .click();
    const logoutModal = page.getByRole("dialog");
    await expect(
      logoutModal.getByRole("heading", { name: "ออกจากระบบ?" }),
    ).toBeVisible();
    await logoutModal.getByRole("button", { name: "ยกเลิก" }).click();
    await expect(logoutModal).toHaveCount(0);
    await expect(page).toHaveURL(/\/profile$/);

    // Group page keeps the left menu drawer button (no back arrow)
    await page.goto("/groups/g-shabu");
    await expect(page.getByRole("link", { name: "ย้อนกลับ" })).toHaveCount(0);
    await page.getByRole("button", { name: "เปิดเมนู" }).click();
    await page
      .getByRole("menu", { name: "เมนูนำทาง" })
      .getByRole("menuitem", { name: "ยอดหนี้" })
      .click();
    await expect(page).toHaveURL(/\/debts$/);

    // Bill detail and add-bill pages show a clean back button returning to the group
    await page.goto("/bills/b-shabu-1");
    await page.getByRole("link", { name: "ย้อนกลับ" }).click();
    await expect(page).toHaveURL(/\/groups\/g-shabu$/);

    await page.goto("/groups/g-shabu/add-bill");
    await page.getByRole("link", { name: "ย้อนกลับ" }).click();
    await expect(page).toHaveURL(/\/groups\/g-shabu$/);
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

