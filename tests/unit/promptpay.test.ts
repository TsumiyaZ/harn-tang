import { describe, expect, it } from "vitest";
import {
  buildPromptPayPayload,
  describePromptPayId,
  formatPromptPayId,
} from "@/lib/promptpay";

describe("PromptPay QR payload builder", () => {
  it("recognizes and formats mobile, national ID, and e-wallet identifiers", () => {
    expect(describePromptPayId("081-234-5678")).toBe("mobile");
    expect(formatPromptPayId("0812345678")).toBe("081-234-5678");
    expect(describePromptPayId("1234567890123")).toBe("national-id");
    expect(describePromptPayId("123456789012345")).toBe("ewallet");
    expect(describePromptPayId("12345")).toBeNull();
  });

  it("generates dynamic PromptPay EMVCo payload with amount tag and CRC16", () => {
    const payload = buildPromptPayPayload({
      promptPay: "081-234-5678",
      amount: 650,
    });

    expect(payload).not.toBeNull();
    // Dynamic QR uses POI method "12" and includes tag 54 with "650.00"
    expect(payload).toContain("010212");
    expect(payload).toContain("0066812345678");
    expect(payload).toContain("5406650.00");
    expect(payload).toMatch(/6304[0-9A-F]{4}$/);
  });

  it("generates static PromptPay payload when amount is omitted", () => {
    const payload = buildPromptPayPayload({ promptPay: "0812345678" });
    expect(payload).not.toBeNull();
    expect(payload).toContain("010211");
    expect(payload).not.toContain("5406");
  });

  it("returns null for invalid PromptPay numbers", () => {
    expect(buildPromptPayPayload({ promptPay: "abc" })).toBeNull();
    expect(buildPromptPayPayload({ promptPay: "12345" })).toBeNull();
  });
});

