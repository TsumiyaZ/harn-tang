import type { BrowserContext, Page } from "@playwright/test";
import { createSessionToken, SESSION_COOKIE } from "../../lib/auth";
import { billDebts, calculateBill } from "../../lib/finance";
import type {
  AppSnapshot,
  NewBillInput,
  VerificationMethod,
} from "../../lib/types";

export const TEST_AUTH_SECRET =
  process.env.AUTH_SECRET || "ci-test-auth-secret-harn-tang-2026";

export const TEST_USER = {
  sub: "user-ton",
  email: "ton@harn-tang.test",
  name: "ต้น",
};

/** 1x1 valid PNG bytes for deterministic slip upload testing. */
export const TINY_PNG_BASE64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2dIAAAAASUVORK5CYII=";
export const TINY_PNG_BUFFER = Buffer.from(TINY_PNG_BASE64, "base64");
export const TINY_PNG_DATA_URL = `data:image/png;base64,${TINY_PNG_BASE64}`;

export async function loginAsTestUser(
  context: BrowserContext,
  user = TEST_USER,
) {
  process.env.AUTH_SECRET = TEST_AUTH_SECRET;
  const token = await createSessionToken(user);

  await context.addCookies([
    {
      name: SESSION_COOKIE,
      value: token,
      domain: "127.0.0.1",
      path: "/",
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
}

export function createMockSnapshot(): AppSnapshot {
  const now = "2026-12-18T02:00:00.000Z";
  return {
    currentUserId: "user-ton",
    profile: {
      name: "ต้น",
      email: "ton@harn-tang.test",
      tone: "blue",
    },
    paymentProfile: {
      method: "bank",
      promptPay: "089-111-2222",
      bank: "ธนาคารกสิกรไทย (KBank)",
      bankId: "kbank",
      accountNumber: "011-1-11111-1",
      accountName: "ต้น หารตังค์",
      qrImage: "",
    },
    members: [
      {
        id: "user-ton",
        name: "ต้น",
        initial: "ต",
        tone: "blue",
        email: "ton@harn-tang.test",
        payment: {
          method: "bank",
          promptPay: "089-111-2222",
          bank: "ธนาคารกสิกรไทย (KBank)",
          bankId: "kbank",
          accountNumber: "011-1-11111-1",
          accountName: "ต้น หารตังค์",
          qrImage: "",
        },
      },
      {
        id: "user-fah",
        name: "ฟ้า",
        initial: "ฟ",
        tone: "teal",
        email: "fah@harn-tang.test",
        payment: {
          method: "bank",
          promptPay: "081-234-5678",
          bank: "ธนาคารกสิกรไทย (KBank)",
          bankId: "kbank",
          accountNumber: "012-3-41234-5",
          accountName: "ฟ้าใส ใจดี",
          qrImage: "",
        },
      },
    ],
    groups: [
      {
        id: "g-shabu",
        name: "ชาบูวันศุกร์",
        emoji: "🍲",
        inviteCode: "SHABU1",
        memberIds: ["user-ton", "user-fah"],
        createdAt: now,
      },
    ],
    bills: [
      {
        id: "b-shabu-1",
        groupId: "g-shabu",
        title: "ชาบูหม้อไฟ",
        icon: "restaurant",
        paidById: "user-fah",
        createdAt: now,
        items: [],
        splitMode: "equal",
        participantIds: ["user-ton", "user-fah"],
        vatPercent: 0,
        servicePercent: 0,
        subtotal: 1300,
        vatAmount: 0,
        serviceAmount: 0,
        total: 1300,
        shares: { "user-ton": 650, "user-fah": 650 },
        source: "manual",
      },
    ],
    ledger: [
      {
        id: "l-1",
        groupId: "g-shabu",
        fromId: "user-ton",
        toId: "user-fah",
        amount: 650,
        kind: "bill",
        billId: "b-shabu-1",
        hasSlip: false,
        createdAt: now,
      },
    ],
    notifications: [
      {
        id: "11111111-1111-4111-8111-111111111111",
        userId: "user-ton",
        actorId: "user-fah",
        groupId: "g-shabu",
        expenseId: "b-shabu-1",
        type: "new_bill",
        title: "ชาบูหม้อไฟ",
        message: "ฟ้า เพิ่มบิลใหม่ ชาบูหม้อไฟ ในกลุ่ม ชาบูวันศุกร์",
        amount: 650,
        isRead: false,
        createdAt: now,
      },
    ],
    realtime: null,
  };
}

export interface SlipMockController {
  mode: "verified" | "duplicate";
  method: VerificationMethod;
}

export async function installApiMocks(
  page: Page,
  snapshot: AppSnapshot,
  slipController: SlipMockController = { mode: "verified", method: "checkslips" },
) {
  await page.route("**/api/state", async (route) => {
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(snapshot),
    });
  });

  await page.route("**/api/notifications", async (route) => {
    const method = route.request().method();
    if (method === "PATCH") {
      const body = route.request().postDataJSON() as {
        id?: string;
        all?: boolean;
      };
      if (body?.all) {
        snapshot.notifications = snapshot.notifications.map((n) => ({
          ...n,
          isRead: true,
        }));
      } else if (body?.id) {
        snapshot.notifications = snapshot.notifications.map((n) =>
          n.id === body.id ? { ...n, isRead: true } : n,
        );
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ ok: true }),
      });
      return;
    }

    const unreadCount = snapshot.notifications.filter((n) => !n.isRead).length;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        notifications: snapshot.notifications,
        unreadCount,
      }),
    });
  });

  await page.route("**/api/settlements/verify-slip", async (route) => {
    if (slipController.mode === "duplicate") {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          ok: false,
          status: "duplicate",
          code: "duplicate_slip",
          message: "สลิปนี้ถูกใช้งานไปแล้ว",
          verificationMethod: null,
          usedFallback: false,
          slipUrl: null,
          verificationToken: null,
          extracted: {
            amount: null,
            transRef: null,
            senderName: null,
            receiverName: null,
            receiverAccount: null,
            transactionDate: null,
          },
          checks: {
            expectedAmount: 650,
            amountMatched: false,
            receiverStatus: "skipped",
          },
        }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        status: "verified",
        code: "verified",
        message: "ตรวจสอบสลิปผ่าน CheckSlips เรียบร้อยแล้ว",
        verificationMethod: slipController.method,
        usedFallback: slipController.method === "vision_ai",
        slipUrl: TINY_PNG_DATA_URL,
        verificationToken: "mock-verified-token",
        extracted: {
          amount: 650,
          transRef: "202612181430001234",
          senderName: "นาย ต้น",
          receiverName: "ฟ้าใส ใจดี",
          receiverAccount: "XXX-X-X1234-X",
          transactionDate: "2026-12-18 14:30",
        },
        checks: {
          expectedAmount: 650,
          amountMatched: true,
          receiverStatus: "matched",
        },
      }),
    });
  });

  await page.route("**/api/settlements", async (route) => {
    const body = route.request().postDataJSON() as {
      otherId: string;
      amount: number;
      billId?: string;
      slip?: { verificationToken?: string; slipUrl?: string } | null;
    };

    snapshot.ledger = [
      {
        id: `l-settle-${Date.now()}`,
        groupId: "g-shabu",
        fromId: body.otherId,
        toId: snapshot.currentUserId,
        amount: body.amount,
        kind: "settlement",
        billId: body.billId,
        hasSlip: Boolean(body.slip),
        slipUrl: body.slip ? (body.slip.slipUrl ?? TINY_PNG_DATA_URL) : undefined,
        verificationMethod: body.slip?.verificationToken
          ? slipController.method
          : undefined,
        createdAt: new Date().toISOString(),
      },
      ...snapshot.ledger,
    ];

    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ settled: body.amount }),
    });
  });

  await page.route("**/api/bills/*", async (route) => {
    const url = new URL(route.request().url());
    const billId = url.pathname.split("/").pop() ?? "";
    const method = route.request().method();

    if (method === "PATCH") {
      const input = route.request().postDataJSON() as NewBillInput;
      const existing = snapshot.bills.find((b) => b.id === billId);
      if (!existing) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ error: "bill_not_found" }),
        });
        return;
      }
      if (existing.paidById !== snapshot.currentUserId) {
        await route.fulfill({
          status: 403,
          contentType: "application/json",
          body: JSON.stringify({ error: "forbidden" }),
        });
        return;
      }

      const calculated = calculateBill(input);
      const updated = {
        ...existing,
        title: input.title.trim(),
        icon: input.icon || existing.icon,
        imageUrl: input.imageUrl || undefined,
        paidById: input.paidById,
        splitMode: input.splitMode,
        items: input.items,
        participantIds: input.participantIds,
        exactShares: input.exactShares,
        vatPercent: input.vatPercent,
        servicePercent: input.servicePercent,
        subtotal: calculated.subtotal,
        vatAmount: calculated.vatAmount,
        serviceAmount: calculated.serviceAmount,
        total: calculated.total,
        shares: calculated.shares,
        note: input.note?.trim() || undefined,
      };
      snapshot.bills = snapshot.bills.map((b) =>
        b.id === billId ? updated : b,
      );
      snapshot.ledger = [
        ...snapshot.ledger.filter(
          (l) => !(l.billId === billId && l.kind === "bill"),
        ),
        ...Object.entries(calculated.shares)
          .filter(([id, amt]) => id !== input.paidById && amt > 0.004)
          .map(([id, amt]) => ({
            id: `l-edit-${id}-${Date.now()}`,
            groupId: existing.groupId,
            fromId: id,
            toId: input.paidById,
            amount: amt,
            kind: "bill" as const,
            billId,
            hasSlip: false,
            createdAt: existing.createdAt,
          })),
      ];

      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ bill: updated }),
      });
      return;
    }

    await route.continue();
  });

  await page.route("**/api/groups/*", async (route) => {
    const url = new URL(route.request().url());
    const groupId = url.pathname.split("/").pop() ?? "";
    const method = route.request().method();

    if (method === "PATCH") {
      const body = route.request().postDataJSON() as {
        name: string;
        emoji: string;
        imageUrl?: string | null;
      };
      const existing = snapshot.groups.find((g) => g.id === groupId);
      if (!existing) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ error: "group_not_found" }),
        });
        return;
      }
      const updated = {
        ...existing,
        name: body.name.trim(),
        emoji: body.emoji,
        imageUrl: body.imageUrl ?? undefined,
      };
      snapshot.groups = snapshot.groups.map((g) =>
        g.id === groupId ? updated : g,
      );
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ group: updated }),
      });
      return;
    }

    if (method === "DELETE") {
      const existing = snapshot.groups.find((g) => g.id === groupId);
      if (!existing) {
        await route.fulfill({
          status: 404,
          contentType: "application/json",
          body: JSON.stringify({ error: "group_not_found" }),
        });
        return;
      }
      if (
        existing.memberIds.length > 1 &&
        billDebts(snapshot.ledger, snapshot.currentUserId, groupId).length > 0
      ) {
        await route.fulfill({
          status: 409,
          contentType: "application/json",
          body: JSON.stringify({ error: "unsettled_group_debts" }),
        });
        return;
      }
      snapshot.groups = snapshot.groups.filter((g) => g.id !== groupId);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          left: true,
          groupDeleted: existing.memberIds.length <= 1,
        }),
      });
      return;
    }

    await route.continue();
  });
}

