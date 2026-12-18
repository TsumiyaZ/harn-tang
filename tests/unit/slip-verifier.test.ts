import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import {
  evaluateReceiverMatch,
  signSlipVerificationToken,
  verifySlipVerificationToken,
  verifyTransferSlip,
} from "@/lib/slip-verifier";

async function makeBlankSlipPng(): Promise<Buffer> {
  return sharp({
    create: {
      width: 600,
      height: 1000,
      channels: 4,
      background: { r: 255, g: 255, b: 255, alpha: 1 },
    },
  })
    .png()
    .toBuffer();
}

describe("hybrid slip verifier", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.AUTH_SECRET = "unit-test-slip-secret-32-chars-minimum";
    process.env.CHECKSLIPS_API_KEY = "sv_test_dummy_key";
    process.env.CHECKSLIPS_API_URL = "https://api.checkslips.test";
    process.env.CHECKSLIPS_TENANT_ID = "tenant-test";
    process.env.GEMINI_API_KEY = "gemini-test-key";
    process.env.GEMINI_MODEL = "gemini-2.5-flash";
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  it("matches masked Thai bank accounts, PromptPay numbers, and Thai names flexibly", () => {
    const creditor = {
      name: "สมชาย",
      accountName: "นาย สมชาย ใจดี",
      accountNumber: "012-3-41234-5",
      promptPay: "081-234-5678",
    };

    // KBank check-digit masked format: xxx-x-x1234-x vs 012-3-41234-5
    expect(
      evaluateReceiverMatch(
        {
          amount: 650,
          transRef: "REF1",
          senderName: "ต้น",
          receiverName: null,
          receiverAccount: "XXX-X-X1234-X",
          transactionDate: "2026-12-18 14:30",
        },
        creditor,
      ),
    ).toBe("matched");

    // PromptPay masked format
    expect(
      evaluateReceiverMatch(
        {
          amount: 650,
          transRef: "REF2",
          senderName: "ต้น",
          receiverName: null,
          receiverAccount: "08X-XXX-5678",
          transactionDate: "2026-12-18 14:30",
        },
        creditor,
      ),
    ).toBe("matched");

    // Masked Thai surname with honorific
    expect(
      evaluateReceiverMatch(
        {
          amount: 650,
          transRef: "REF3",
          senderName: "ต้น",
          receiverName: "นาย สมชาย ใ.",
          receiverAccount: null,
          transactionDate: "2026-12-18 14:30",
        },
        creditor,
      ),
    ).toBe("matched");

    // Completely different receiver -> mismatch
    expect(
      evaluateReceiverMatch(
        {
          amount: 650,
          transRef: "REF4",
          senderName: "ต้น",
          receiverName: "นางสาว ฟ้าใส รักดี",
          receiverAccount: "XXX-X-X9999-X",
          transactionDate: "2026-12-18 14:30",
        },
        creditor,
      ),
    ).toBe("mismatch");

    // Hyphenated 13-digit Thai National ID PromptPay mask (e.g. x-xxxx-xxxxx-36-55 / x-xxxx-xxxx3-65-5)
    const idCreditor = {
      name: "I'am Anat_chaya",
      accountName: "I'am Anat_chaya",
      promptPay: "1-3499-01585-36-55",
    };
    expect(
      evaluateReceiverMatch(
        {
          amount: 1,
          transRef: "REF5",
          senderName: "นาย วัชรกร ช",
          receiverName: "น.ส. อนัตชญา ป",
          receiverAccount: "x-xxxx-xxxxx-36-55",
          transactionDate: "18 ธ.ค. 69 11:03",
        },
        idCreditor,
      ),
    ).toBe("matched");

    // PromptPay-only creditor with English nickname whose bank resolved to 10-digit account mask -> skipped (no false warning)
    expect(
      evaluateReceiverMatch(
        {
          amount: 1,
          transRef: "REF6",
          senderName: "นาย วัชรกร ช",
          receiverName: "น.ส. อนัตชญา ป",
          receiverAccount: "xxx-x-x8812-x",
          transactionDate: "18 ธ.ค. 69 11:03",
        },
        idCreditor,
      ),
    ).toBe("skipped");
  });

  it("signs and verifies slip tokens and rejects tampering", () => {
    const token = signSlipVerificationToken({
      userId: "u1",
      counterpartyId: "u2",
      slipUrl: "https://example.com/slip.jpg",
      qrHash: "a".repeat(64),
      transRef: "TX123",
      amount: 650,
      expectedAmount: 650,
      senderName: "ต้น",
      receiverName: "สมชาย",
      receiverAccount: "XXX-X-X1234-X",
      transactionDate: "2026-12-18 14:30",
      verificationMethod: "checkslips",
      status: "verified",
      checkslipsId: "ver_123",
    });

    const verified = verifySlipVerificationToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.amount).toBe(650);
    expect(verified?.verificationMethod).toBe("checkslips");

    const tampered = `${token.slice(0, -3)}XYZ`;
    expect(verifySlipVerificationToken(tampered)).toBeNull();
  });

  it("does NOT fallback when CheckSlips explicitly rejects a fake/invalid slip", async () => {
    const bytes = await makeBlankSlipPng();
    const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          success: true,
          data: {
            verification_id: "ver_fake",
            status: "rejected",
            bank_record_found: false,
            result_summary: { message: "ไม่พบรายการโอนในระบบธนาคาร" },
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const result = await verifyTransferSlip({
      bytes,
      mimeType: "image/png",
      expectedAmount: 650,
      creditor: { name: "สมชาย", accountNumber: "0123412345" },
      checkDuplicate: async () => ({ isDuplicate: false, reason: null }),
    });

    expect(result.ok).toBe(false);
    expect(result.status).toBe("rejected");
    expect(result.usedFallback).toBe(false);
    expect(result.verificationMethod).toBe("checkslips");
    // Only CheckSlips was called — Gemini fallback must NOT be called.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("automatically falls back to Vision AI when CheckSlips returns HTTP 429 quota exceeded", async () => {
    const bytes = await makeBlankSlipPng();
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});

    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: "quota exceeded" }), {
          status: 429,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        is_bank_slip: true,
                        amount: 650.0,
                        receiver_name: "นาย สมชาย ใจดี",
                        receiver_account_masked: "xxx-x-x1234-x",
                        sender_name: "นาย ต้น",
                        transaction_date: "2026-12-18 14:30",
                        trans_ref: "202612181430001234",
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    const result = await verifyTransferSlip({
      bytes,
      mimeType: "image/png",
      expectedAmount: 650,
      creditor: {
        name: "สมชาย",
        accountName: "สมชาย ใจดี",
        accountNumber: "012-3-41234-5",
      },
      checkDuplicate: async () => ({ isDuplicate: false, reason: null }),
    });

    expect(warnSpy).toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(result.ok).toBe(true);
    expect(result.status).toBe("verified");
    expect(result.verificationMethod).toBe("vision_ai");
    expect(result.usedFallback).toBe(true);
    expect(result.extracted.amount).toBe(650);
    expect(result.extracted.transRef).toBe("202612181430001234");
  });

  it("blocks duplicate trans_ref detected against our database", async () => {
    const bytes = await makeBlankSlipPng();
    vi.spyOn(console, "warn").mockImplementation(() => {});
    delete process.env.CHECKSLIPS_API_KEY;

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      is_bank_slip: true,
                      amount: 650,
                      receiver_name: "สมชาย ใจดี",
                      receiver_account_masked: "xxx-x-x1234-x",
                      sender_name: "ต้น",
                      transaction_date: "2026-12-18 14:30",
                      trans_ref: "DUP_REF_999",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const result = await verifyTransferSlip({
      bytes,
      mimeType: "image/png",
      expectedAmount: 650,
      creditor: { name: "สมชาย", accountNumber: "0123412345" },
      checkDuplicate: async ({ transRef }) => ({
        isDuplicate: transRef === "DUP_REF_999",
        reason: transRef === "DUP_REF_999" ? "trans_ref" : null,
      }),
    });

    expect(result.ok).toBe(false);
    expect(result.status).toBe("duplicate");
    expect(result.message).toBe("สลิปนี้ถูกใช้งานไปแล้ว");
  });
});

