import { beforeAll, describe, expect, it } from "vitest";
import {
  createSessionToken,
  isSafeNextPath,
  verifySessionToken,
} from "@/lib/auth";

describe("session auth & open-redirect protection", () => {
  beforeAll(() => {
    process.env.AUTH_SECRET = "unit-test-auth-secret-32-chars-minimum";
  });

  it("creates and verifies a signed HMAC session token", async () => {
    const token = await createSessionToken({
      sub: "google-sub-123",
      email: "user@example.com",
      name: "ต้น",
      picture: "https://example.com/avatar.png",
    });

    const verified = await verifySessionToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.sub).toBe("google-sub-123");
    expect(verified?.email).toBe("user@example.com");
    expect(verified?.name).toBe("ต้น");
  });

  it("rejects tampered or malformed session tokens", async () => {
    const token = await createSessionToken({
      sub: "google-sub-123",
      email: "user@example.com",
      name: "ต้น",
    });
    const tampered = `${token.slice(0, -4)}AAAA`;

    expect(await verifySessionToken(tampered)).toBeNull();
    expect(await verifySessionToken("not-a-token")).toBeNull();
  });

  it("allows safe internal redirect paths and blocks external/protocol-relative ones", () => {
    expect(isSafeNextPath("/groups")).toBe(true);
    expect(isSafeNextPath("/join/ABC123")).toBe(true);
    expect(isSafeNextPath("//evil.com")).toBe(false);
    expect(isSafeNextPath("https://evil.com")).toBe(false);
    expect(isSafeNextPath("/\\evil.com")).toBe(false);
    expect(isSafeNextPath(null)).toBe(false);
  });
});

