import crypto from "node:crypto";
import jsQR from "jsqr";
import sharp, { type Sharp } from "sharp";
import { getGeminiConfig } from "@/lib/receipt-scan";
import type { VerificationMethod } from "@/lib/types";
import { round2 } from "@/lib/utils";

export const SLIP_MAX_BYTES = 5 * 1024 * 1024;
export const SLIP_ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;

const CHECKSLIPS_DEFAULT_URL = "https://api.checkslips.com";
const CHECKSLIPS_TIMEOUT_MS = 8_000;
const CHECKSLIPS_POLL_INTERVAL_MS = 600;
const GEMINI_SLIP_TIMEOUT_MS = 30_000;
const SLIP_TOKEN_TTL_MS = 15 * 60 * 1000;

export type SlipVerificationStatus =
  | "verified"
  | "mismatch"
  | "duplicate"
  | "rejected";

export type ReceiverCheckStatus = "matched" | "mismatch" | "skipped";

export interface SlipCreditorInfo {
  name: string;
  accountName?: string;
  accountNumber?: string;
  promptPay?: string;
  bankId?: string;
  bankName?: string;
}

export interface SlipExtractedData {
  amount: number | null;
  transRef: string | null;
  senderName: string | null;
  receiverName: string | null;
  receiverAccount: string | null;
  transactionDate: string | null;
}

export interface SlipVerificationResult {
  ok: boolean;
  status: SlipVerificationStatus;
  code:
    | "verified"
    | "duplicate_slip"
    | "fake_or_invalid_slip"
    | "not_a_bank_slip"
    | "amount_mismatch"
    | "receiver_mismatch"
    | "missing_amount"
    | "verification_unavailable";
  message: string;
  verificationMethod: VerificationMethod | null;
  usedFallback: boolean;
  fallbackReason?: string;
  qrHash: string | null;
  checkslipsId: string | null;
  extracted: SlipExtractedData;
  checks: {
    expectedAmount: number;
    amountMatched: boolean;
    receiverStatus: ReceiverCheckStatus;
  };
}

export interface SignedSlipPayload {
  v: 1;
  exp: number;
  userId: string;
  counterpartyId: string;
  slipUrl: string | null;
  qrHash: string | null;
  transRef: string | null;
  amount: number | null;
  expectedAmount: number;
  senderName: string | null;
  receiverName: string | null;
  receiverAccount: string | null;
  transactionDate: string | null;
  verificationMethod: VerificationMethod;
  status: "verified" | "warning";
  checkslipsId: string | null;
}

export type DuplicateCheckFn = (input: {
  qrHash?: string | null;
  transRef?: string | null;
}) => Promise<{ isDuplicate: boolean; reason: "qr_hash" | "trans_ref" | null }>;

export function isAllowedSlipType(type: string): boolean {
  return (SLIP_ALLOWED_TYPES as readonly string[]).includes(type.toLowerCase());
}

function emptyExtracted(): SlipExtractedData {
  return {
    amount: null,
    transRef: null,
    senderName: null,
    receiverName: null,
    receiverAccount: null,
    transactionDate: null,
  };
}

function cleanText(value: unknown, maxLen = 180): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

function cleanAmount(value: unknown): number | null {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return null;
  return round2(num);
}

// ---------------------------------------------------------------------------
// Step 0: Free local Mini-QR decoding via jsQR (full image + bottom-right 40%)
// ---------------------------------------------------------------------------
async function scanBufferForQr(
  pipeline: Sharp,
  inversionAttempts: "dontInvert" | "attemptBoth",
): Promise<string | null> {
  const { data, info } = await pipeline
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (!info.width || !info.height) return null;

  const rgba = new Uint8ClampedArray(
    data.buffer,
    data.byteOffset,
    data.byteLength,
  );
  const decoded = jsQR(rgba, info.width, info.height, { inversionAttempts });
  const text = decoded?.data?.trim();
  return text || null;
}

export async function decodeSlipMiniQr(
  bytes: Buffer,
): Promise<{ raw: string; hash: string } | null> {
  try {
    // Auto-orient according to EXIF so bottom-right crop matches visual orientation.
    const oriented = await sharp(bytes).rotate().toBuffer();
    const meta = await sharp(oriented).metadata();
    const width = meta.width ?? 0;
    const height = meta.height ?? 0;
    if (width < 40 || height < 40) return null;

    // Pass 1: Scan the whole image (capped at 1400px for speed).
    const fullScan = await scanBufferForQr(
      sharp(oriented).resize({
        width: 1400,
        height: 1400,
        fit: "inside",
        withoutEnlargement: true,
      }),
      "dontInvert",
    );

    if (fullScan) {
      return {
        raw: fullScan,
        hash: crypto.createHash("sha256").update(fullScan).digest("hex"),
      };
    }

    // Pass 2: Crop the bottom-right ~40% region where Thai bank Mini-QRs sit
    // and rescan at crisp resolution.
    const cropWidth = Math.max(80, Math.round(width * 0.44));
    const cropHeight = Math.max(80, Math.round(height * 0.44));
    const left = Math.max(0, width - cropWidth);
    const top = Math.max(0, height - cropHeight);

    const cornerScan = await scanBufferForQr(
      sharp(oriented)
        .extract({ left, top, width: cropWidth, height: cropHeight })
        .resize({
          width: 900,
          height: 900,
          fit: "inside",
          withoutEnlargement: true,
        }),
      "attemptBoth",
    );

    if (cornerScan) {
      return {
        raw: cornerScan,
        hash: crypto.createHash("sha256").update(cornerScan).digest("hex"),
      };
    }

    return null;
  } catch (error) {
    console.warn(
      "[slip-verifier] Step 0 jsQR scan skipped:",
      error instanceof Error ? error.message : "decode_error",
    );
    return null;
  }
}

// ---------------------------------------------------------------------------
// Step 1 (Primary): CheckSlips API (https://api.checkslips.com)
// ---------------------------------------------------------------------------
interface CheckSlipsParty {
  name?: { th?: string | null; en?: string | null } | string | null;
  account?: {
    name?: { th?: string | null; en?: string | null } | null;
    masked?: string | null;
    proxy_type?: string | null;
  } | null;
}

interface CheckSlipsData {
  verification_id?: string | null;
  status?: string | null;
  authenticity_status?: string | null;
  bank_record_found?: boolean | null;
  is_duplicate?: boolean | null;
  amount?: number | string | null;
  transaction_date?: string | null;
  trans_ref?: string | null;
  sender_name?: string | null;
  receiver_name?: string | null;
  sender?: CheckSlipsParty | null;
  receiver?: CheckSlipsParty | null;
  result_summary?: {
    code?: string | null;
    title?: string | null;
    message?: string | null;
  } | null;
}

type CheckSlipsOutcome =
  | {
      outcome: "success";
      extracted: SlipExtractedData;
      checkslipsId: string | null;
    }
  | { outcome: "duplicate"; message: string }
  | { outcome: "rejected"; message: string }
  | { outcome: "fallback"; reason: string };

function isQuotaOrServerError(status: number, bodyText: string): boolean {
  if (status === 401 || status === 402 || status === 429 || status >= 500) {
    return true;
  }
  return /quota|credit|limit.?exceeded|insufficient|rate.?limit|service.?unavailable/i.test(
    bodyText,
  );
}

function extractPartyName(
  direct: string | null | undefined,
  party: CheckSlipsParty | null | undefined,
): string | null {
  const directClean = cleanText(direct);
  if (directClean) return directClean;

  const accountName = party?.account?.name;
  if (accountName) {
    const th = cleanText(accountName.th);
    if (th) return th;
    const en = cleanText(accountName.en);
    if (en) return en;
  }

  if (typeof party?.name === "string") {
    return cleanText(party.name);
  }
  if (party?.name && typeof party.name === "object") {
    return cleanText(party.name.th) ?? cleanText(party.name.en);
  }
  return null;
}

function getCheckSlipsConfig(): {
  apiKey: string;
  baseUrl: string;
  tenantId: string | null;
} | null {
  const apiKey = process.env.CHECKSLIPS_API_KEY?.trim();
  if (!apiKey) return null;
  const baseUrl = (
    process.env.CHECKSLIPS_API_URL?.trim() || CHECKSLIPS_DEFAULT_URL
  ).replace(/\/+$/, "");
  const tenantId = process.env.CHECKSLIPS_TENANT_ID?.trim() || null;
  return { apiKey, baseUrl, tenantId };
}

function checkSlipsHeaders(config: {
  apiKey: string;
  tenantId: string | null;
}): Record<string, string> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${config.apiKey}`,
  };
  if (config.tenantId) {
    headers["X-Tenant-ID"] = config.tenantId;
  }
  return headers;
}

async function verifyWithCheckSlips({
  bytes,
  mimeType,
  expectedAmount,
}: {
  bytes: Buffer;
  mimeType: string;
  expectedAmount: number;
}): Promise<CheckSlipsOutcome> {
  const config = getCheckSlipsConfig();
  if (!config) {
    return { outcome: "fallback", reason: "missing_checkslips_api_key" };
  }

  const deadline = Date.now() + CHECKSLIPS_TIMEOUT_MS;
  const remainingMs = () => Math.max(250, deadline - Date.now());

  try {
    const ext =
      mimeType === "image/png"
        ? "png"
        : mimeType === "image/webp"
          ? "webp"
          : "jpg";
    const form = new FormData();
    form.append(
      "image",
      new Blob([new Uint8Array(bytes)], { type: mimeType }),
      `slip.${ext}`,
    );
    form.append("match_amount", expectedAmount.toFixed(2));
    form.append("check_duplicate", "true");
    form.append("receiver_validation_mode", "none");

    const submitRes = await fetch(`${config.baseUrl}/v1/verify`, {
      method: "POST",
      headers: checkSlipsHeaders(config),
      body: form,
      signal: AbortSignal.timeout(remainingMs()),
      cache: "no-store",
    });

    const submitText = await submitRes.text().catch(() => "");
    if (!submitRes.ok) {
      if (isQuotaOrServerError(submitRes.status, submitText)) {
        return {
          outcome: "fallback",
          reason: `checkslips_http_${submitRes.status}`,
        };
      }
      // Explicit 4xx rejection from CheckSlips (e.g. bad/unreadable image).
      if (submitRes.status === 400 || submitRes.status === 422) {
        return {
          outcome: "rejected",
          message: "ไม่พบข้อมูลสลิปที่ถูกต้อง กรุณาอัปโหลดรูปสลิปโอนเงินที่ชัดเจน",
        };
      }
      return {
        outcome: "fallback",
        reason: `checkslips_unexpected_${submitRes.status}`,
      };
    }

    let payload: { data?: CheckSlipsData; message?: string };
    try {
      payload = JSON.parse(submitText) as {
        data?: CheckSlipsData;
        message?: string;
      };
    } catch {
      return { outcome: "fallback", reason: "checkslips_invalid_json" };
    }

    let data = payload.data ?? {};
    const verificationId = cleanText(data.verification_id, 120);
    let status = String(data.status ?? "").toLowerCase();

    // CheckSlips returns 202 Accepted while processing in async queue: poll until done or 8s deadline.
    while (
      verificationId &&
      (submitRes.status === 202 ||
        status === "pending" ||
        status === "processing" ||
        status === "queued" ||
        !status)
    ) {
      const waitLeft = deadline - Date.now();
      if (waitLeft <= 300) {
        return { outcome: "fallback", reason: "checkslips_poll_timeout" };
      }

      await new Promise((resolve) =>
        setTimeout(resolve, Math.min(CHECKSLIPS_POLL_INTERVAL_MS, waitLeft - 200)),
      );

      if (Date.now() >= deadline) {
        return { outcome: "fallback", reason: "checkslips_poll_timeout" };
      }

      const pollRes = await fetch(
        `${config.baseUrl}/v1/verify/${encodeURIComponent(verificationId)}`,
        {
          method: "GET",
          headers: checkSlipsHeaders(config),
          signal: AbortSignal.timeout(remainingMs()),
          cache: "no-store",
        },
      );

      const pollText = await pollRes.text().catch(() => "");
      if (!pollRes.ok) {
        if (isQuotaOrServerError(pollRes.status, pollText)) {
          return {
            outcome: "fallback",
            reason: `checkslips_poll_http_${pollRes.status}`,
          };
        }
        return { outcome: "fallback", reason: `checkslips_poll_${pollRes.status}` };
      }

      try {
        const polled = JSON.parse(pollText) as { data?: CheckSlipsData };
        data = polled.data ?? {};
        status = String(data.status ?? "").toLowerCase();
      } catch {
        return { outcome: "fallback", reason: "checkslips_poll_invalid_json" };
      }

      if (
        status &&
        status !== "pending" &&
        status !== "processing" &&
        status !== "queued"
      ) {
        break;
      }
    }

    if (
      !status ||
      status === "pending" ||
      status === "processing" ||
      status === "queued"
    ) {
      return { outcome: "fallback", reason: "checkslips_incomplete_timeout" };
    }

    // Explicit duplicate from CheckSlips — NEVER fallback.
    if (data.is_duplicate === true || status === "duplicate") {
      return {
        outcome: "duplicate",
        message: "สลิปนี้ถูกใช้งานไปแล้ว",
      };
    }

    // Explicit fake / rejected / no bank record — NEVER fallback.
    const authStatus = String(data.authenticity_status ?? "").toLowerCase();
    const isExplicitFake =
      status === "rejected" ||
      status === "failed" ||
      data.bank_record_found === false ||
      [
        "fake",
        "forged",
        "tampered",
        "invalid",
        "rejected",
        "not_a_slip",
        "mismatch",
      ].includes(authStatus);

    if (isExplicitFake) {
      return {
        outcome: "rejected",
        message:
          cleanText(data.result_summary?.message, 160) ||
          "ไม่พบรายการโอนจริงในระบบธนาคาร หรือสลิปไม่ถูกต้อง",
      };
    }

    const extracted: SlipExtractedData = {
      amount: cleanAmount(data.amount),
      transRef: cleanText(data.trans_ref, 120),
      senderName: extractPartyName(data.sender_name, data.sender),
      receiverName: extractPartyName(data.receiver_name, data.receiver),
      receiverAccount: cleanText(data.receiver?.account?.masked, 80),
      transactionDate: cleanText(data.transaction_date, 80),
    };

    return {
      outcome: "success",
      extracted,
      checkslipsId: verificationId,
    };
  } catch (error) {
    const reason =
      error instanceof Error ? error.name || error.message : "network_error";
    return { outcome: "fallback", reason: `checkslips_${reason}` };
  }
}

// ---------------------------------------------------------------------------
// Step 2 (Automatic Fallback): Gemini Vision AI (existing project Vision API)
// ---------------------------------------------------------------------------
const SLIP_VISION_PROMPT = `You are a Thai bank transfer slip verification assistant for the Harn-Tang app.
Inspect the attached image carefully and return ONLY valid JSON matching the schema.

CRITICAL layout rule for Thai bank slips (K PLUS, SCB EASY, Krungthai NEXT, Bangkok Bank, KMA, ttb touch, MyMo, TrueMoney):
- Thai slips display TWO parties vertically separated by a downward arrow (↓):
  1) The TOP party (above the arrow / labeled "จาก" or "From") is ALWAYS the SENDER ("sender_name", "sender_account_masked").
  2) The BOTTOM party (below the arrow / labeled "ไปยัง", "ถึง", "To", "ผู้รับ", or "พร้อมเพย์" / "PromptPay") is ALWAYS the RECEIVER ("receiver_name", "receiver_account_masked").
- NEVER put the top (sender) person or top account number into "receiver_name" or "receiver_account_masked". Double-check which block is BELOW the arrow!

Rules:
1. "is_bank_slip": set to true ONLY if the image is a genuine Thai bank / PromptPay / e-Wallet transfer confirmation slip. If it is a restaurant receipt, random photo, meme, blank screenshot, or a QR code for receiving payment (not a completed transfer slip), set "is_bank_slip": false.
2. "amount": exact transferred amount in THB as a number (e.g. 650.00 or 1.00). Use 0 if unreadable.
3. "sender_name": exact name of the TOP party (ผู้โอน / From), or "" if absent.
4. "sender_account_masked": exact masked account number of the TOP party (ผู้โอน), or "" if absent.
5. "receiver_name": exact name of the BOTTOM party (ผู้รับ / To), keeping Thai or English exactly as shown, or "" if absent.
6. "receiver_account_masked": exact masked account number or PromptPay ID of the BOTTOM party (ผู้รับ / To, e.g. "xxx-x-x1234-x", "08x-xxx-5678", "x-xxxx-xxxxx-36-55", or "xxx-xxx-3655"), or "" if absent.
7. "transaction_date": transfer date and time printed on the slip (e.g. "18 ธ.ค. 69 11:03" or "2026-12-18 14:30"), or "" if absent.
8. "trans_ref": exact transaction reference / เลขที่รายการ / รหัสอ้างอิง printed on the slip with spaces removed, or "" if absent.`;

const SLIP_VISION_SCHEMA = {
  type: "OBJECT",
  properties: {
    is_bank_slip: { type: "BOOLEAN" },
    amount: { type: "NUMBER" },
    sender_name: { type: "STRING" },
    sender_account_masked: { type: "STRING" },
    receiver_name: { type: "STRING" },
    receiver_account_masked: { type: "STRING" },
    transaction_date: { type: "STRING" },
    trans_ref: { type: "STRING" },
  },
  required: [
    "is_bank_slip",
    "amount",
    "sender_name",
    "sender_account_masked",
    "receiver_name",
    "receiver_account_masked",
    "transaction_date",
    "trans_ref",
  ],
};

interface RawVisionSlip {
  is_bank_slip?: boolean;
  amount?: number;
  sender_name?: string;
  sender_account_masked?: string;
  receiver_name?: string;
  receiver_account_masked?: string;
  transaction_date?: string;
  trans_ref?: string;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string; thought?: boolean }>;
    };
  }>;
}

type VisionOutcome =
  | { outcome: "success"; extracted: SlipExtractedData }
  | { outcome: "not_a_bank_slip"; message: string }
  | { outcome: "unavailable"; message: string };

async function verifyWithVisionAi({
  bytes,
  mimeType,
}: {
  bytes: Buffer;
  mimeType: string;
}): Promise<VisionOutcome> {
  const config = getGeminiConfig();
  if (!config) {
    return {
      outcome: "unavailable",
      message: "ระบบตรวจสลิปอัตโนมัติยังไม่พร้อมใช้งานในขณะนี้",
    };
  }

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.model)}:generateContent`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": config.apiKey,
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { text: SLIP_VISION_PROMPT },
              {
                inline_data: {
                  mime_type: mimeType,
                  data: bytes.toString("base64"),
                },
              },
            ],
          },
        ],
        generationConfig: {
          temperature: 0.05,
          responseMimeType: "application/json",
          responseSchema: SLIP_VISION_SCHEMA,
        },
      }),
      signal: AbortSignal.timeout(GEMINI_SLIP_TIMEOUT_MS),
      cache: "no-store",
    });

    if (!response.ok) {
      console.warn(
        "[slip-verifier] Vision AI fallback returned HTTP",
        response.status,
      );
      return {
        outcome: "unavailable",
        message: "ไม่สามารถตรวจสอบสลิปได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง",
      };
    }

    const data = (await response.json()) as GeminiResponse;
    const text = data.candidates?.[0]?.content?.parts
      ?.filter((part) => !part.thought)
      .map((part) => part.text ?? "")
      .join("")
      .trim();

    if (!text) {
      return {
        outcome: "unavailable",
        message: "ไม่สามารถอ่านข้อมูลจากรูปสลิปได้ กรุณาลองใหม่",
      };
    }

    const cleaned = text
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "");
    const parsed = JSON.parse(cleaned) as RawVisionSlip;

    if (parsed.is_bank_slip === false) {
      return {
        outcome: "not_a_bank_slip",
        message: "รูปที่อัปโหลดไม่ใช่สลิปโอนเงิน กรุณาเลือกภาพสลิปจากแอปธนาคาร",
      };
    }

    return {
      outcome: "success",
      extracted: {
        amount: cleanAmount(parsed.amount),
        transRef: cleanText(parsed.trans_ref?.replace(/\s+/g, ""), 120),
        senderName: cleanText(parsed.sender_name, 140),
        receiverName: cleanText(parsed.receiver_name, 140),
        receiverAccount: cleanText(parsed.receiver_account_masked, 80),
        transactionDate: cleanText(parsed.transaction_date, 80),
      },
    };
  } catch (error) {
    console.warn(
      "[slip-verifier] Vision AI fallback error:",
      error instanceof Error ? error.message : "unknown_error",
    );
    return {
      outcome: "unavailable",
      message: "ไม่สามารถตรวจสอบสลิปได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง",
    };
  }
}

// ---------------------------------------------------------------------------
// Flexible Creditor & Amount Validation (±0.01 THB, masked Thai accounts/names)
// ---------------------------------------------------------------------------
const HONORIFIC_RE =
  /^(นาย|นางสาว|นาง|น\.ส\.|ด\.ช\.|ด\.ญ\.|คุณ|mr\.?|mrs\.?|ms\.?|miss|khun)\s*/i;

function normalizeNameTokens(value: string | null | undefined): string[] {
  if (!value) return [];
  const cleaned = value
    .trim()
    .replace(HONORIFIC_RE, "")
    .replace(/[.,/\\()\-_]+/g, " ")
    .replace(/\s+/g, " ")
    .toLowerCase();

  return cleaned
    .split(" ")
    .map((part) => part.trim())
    .filter((part) => part.length >= 2);
}

function matchFlexibleName(
  slipName: string | null,
  targets: Array<string | undefined>,
): boolean {
  const slipTokens = normalizeNameTokens(slipName);
  if (slipTokens.length === 0) return false;

  for (const target of targets) {
    const targetTokens = normalizeNameTokens(target);
    if (targetTokens.length === 0) continue;

    for (const sTok of slipTokens) {
      for (const tTok of targetTokens) {
        if (sTok === tTok) return true;
        if (sTok.length >= 3 && (tTok.startsWith(sTok) || sTok.startsWith(tTok))) {
          return true;
        }
        if (sTok.length >= 4 && (tTok.includes(sTok) || sTok.includes(tTok))) {
          return true;
        }
      }
    }
  }
  return false;
}

function matchMaskedAccountLast4(
  slipMasked: string | null,
  creditor: SlipCreditorInfo,
): boolean {
  if (!slipMasked) return false;
  // Collapse hyphens and spaces first so Thai 13-digit PromptPay masks like
  // "x-xxxx-xxxxx-36-55" or "x-xxxx-xxxx3-65-5" become "xxxxxxxxxx3655".
  const compact = slipMasked.replace(/[\s-]+/g, "");
  const digitGroups = (compact.match(/\d{3,}/g) ?? []).filter(
    (group) => group.length >= 3,
  );
  if (digitGroups.length === 0) return false;

  const candidateAccounts = [creditor.accountNumber, creditor.promptPay]
    .map((val) => (val ?? "").replace(/\D/g, ""))
    .filter((digits) => digits.length >= 4);

  if (candidateAccounts.length === 0) return false;

  // Prefer the last visible digit group (e.g. xxx-x-x1234-x, 08x-xxx-5678, x-xxxx-xxxxx-36-55).
  const primaryGroup = digitGroups[digitGroups.length - 1];
  const last4 = primaryGroup.slice(-4);

  for (const acc of candidateAccounts) {
    // Exact trailing match (e.g. PromptPay 08x-xxx-5678 or 1-xxxx-xxxxx-36-55)
    if (acc.endsWith(last4)) return true;
    // Thai bank check-digit masked match (e.g. xxx-x-x1234-x -> matches acc[-5..-1])
    if (acc.length >= 5 && acc.slice(-5, -1) === last4) return true;
    // Flexible last-6-digits window match for 4-digit visible groups
    if (last4.length === 4 && acc.slice(-6).includes(last4)) return true;
  }

  return false;
}

function hasThaiScript(value: string | null | undefined): boolean {
  return Boolean(value && /[\u0E00-\u0E7F]/.test(value));
}

function hasLatinScript(value: string | null | undefined): boolean {
  return Boolean(value && /[A-Za-z]/.test(value));
}

function looksLikeBankAccountMask(slipMasked: string | null): boolean {
  if (!slipMasked) return false;
  const compact = slipMasked.replace(/[\s-]+/g, "");
  // Standard Thai bank accounts are 10 chars ending with a masked check digit (e.g. xxxxx1234x)
  return compact.length === 10 && /[xX*]$/.test(compact);
}

export function evaluateReceiverMatch(
  extracted: SlipExtractedData,
  creditor: SlipCreditorInfo,
): ReceiverCheckStatus {
  const accountDigits = creditor.accountNumber?.replace(/\D/g, "") ?? "";
  const promptPayDigits = creditor.promptPay?.replace(/\D/g, "") ?? "";
  const hasConfiguredAccount = Boolean(accountDigits || promptPayDigits);
  const hasConfiguredName = Boolean(creditor.accountName?.trim());

  const accountMatched = matchMaskedAccountLast4(
    extracted.receiverAccount,
    creditor,
  );
  const nameMatched = matchFlexibleName(extracted.receiverName, [
    creditor.accountName,
    creditor.name,
  ]);

  if (accountMatched || nameMatched) return "matched";

  // If the creditor never configured a bank account/PromptPay/account name
  // (e.g. only Google display nickname), do not falsely reject.
  if (!hasConfiguredAccount && !hasConfiguredName) {
    return "skipped";
  }

  // If the slip did not expose receiver text/account cleanly, skip rather than hard-fail.
  if (!extracted.receiverName && !extracted.receiverAccount) {
    return "skipped";
  }

  // Real-world Thai PromptPay edge case:
  // When a creditor only saved a 13-digit National ID / mobile PromptPay (no bank account number)
  // AND their profile name is in a different script (e.g. English Google nickname vs Thai bank name),
  // Thai banks (like K PLUS) often resolve PromptPay into the underlying 10-digit bank account mask
  // (xxx-x-x1234-x) — making direct comparison impossible rather than a genuine mismatch.
  const onlyPromptPayNoBankAcc = Boolean(promptPayDigits && !accountDigits);
  const resolvedToBankAcc = looksLikeBankAccountMask(extracted.receiverAccount);
  const targetName = creditor.accountName?.trim() || creditor.name;
  const crossScriptName =
    Boolean(extracted.receiverName) &&
    ((hasThaiScript(extracted.receiverName) &&
      !hasThaiScript(targetName) &&
      hasLatinScript(targetName)) ||
      (hasLatinScript(extracted.receiverName) &&
        !hasLatinScript(targetName) &&
        hasThaiScript(targetName)));

  if (onlyPromptPayNoBankAcc && resolvedToBankAcc && crossScriptName) {
    return "skipped";
  }

  return "mismatch";
}

// ---------------------------------------------------------------------------
// Main Orchestrator: Step 0 (jsQR) -> Step 1 (CheckSlips) -> Step 2 (Vision AI)
// ---------------------------------------------------------------------------
export async function verifyTransferSlip({
  bytes,
  mimeType,
  expectedAmount,
  creditor,
  checkDuplicate,
}: {
  bytes: Buffer;
  mimeType: string;
  expectedAmount: number;
  creditor: SlipCreditorInfo;
  checkDuplicate: DuplicateCheckFn;
}): Promise<SlipVerificationResult> {
  const targetAmount = round2(expectedAmount);

  // Step 0: Free local Mini-QR duplicate guard via jsQR + SHA-256
  const qr = await decodeSlipMiniQr(bytes);
  if (qr) {
    const dup = await checkDuplicate({ qrHash: qr.hash });
    if (dup.isDuplicate) {
      return {
        ok: false,
        status: "duplicate",
        code: "duplicate_slip",
        message: "สลิปนี้ถูกใช้งานไปแล้ว",
        verificationMethod: null,
        usedFallback: false,
        qrHash: qr.hash,
        checkslipsId: null,
        extracted: emptyExtracted(),
        checks: {
          expectedAmount: targetAmount,
          amountMatched: false,
          receiverStatus: "skipped",
        },
      };
    }
  }

  // Step 1 (Primary): CheckSlips API
  let verificationMethod: VerificationMethod = "checkslips";
  let usedFallback = false;
  let fallbackReason: string | undefined;
  let checkslipsId: string | null = null;
  let extracted: SlipExtractedData | null = null;

  const primary = await verifyWithCheckSlips({
    bytes,
    mimeType,
    expectedAmount: targetAmount,
  });

  if (primary.outcome === "duplicate") {
    return {
      ok: false,
      status: "duplicate",
      code: "duplicate_slip",
      message: primary.message,
      verificationMethod: "checkslips",
      usedFallback: false,
      qrHash: qr?.hash ?? null,
      checkslipsId: null,
      extracted: emptyExtracted(),
      checks: {
        expectedAmount: targetAmount,
        amountMatched: false,
        receiverStatus: "skipped",
      },
    };
  }

  if (primary.outcome === "rejected") {
    // NEVER fallback when CheckSlips explicitly determines slip is fake/invalid.
    return {
      ok: false,
      status: "rejected",
      code: "fake_or_invalid_slip",
      message: primary.message,
      verificationMethod: "checkslips",
      usedFallback: false,
      qrHash: qr?.hash ?? null,
      checkslipsId: null,
      extracted: emptyExtracted(),
      checks: {
        expectedAmount: targetAmount,
        amountMatched: false,
        receiverStatus: "skipped",
      },
    };
  }

  if (primary.outcome === "success") {
    extracted = primary.extracted;
    checkslipsId = primary.checkslipsId;
    verificationMethod = "checkslips";
  } else {
    // Fallback Trigger -> Log warning and seamlessly switch to Step 2 (Vision AI)
    usedFallback = true;
    fallbackReason = primary.reason;
    console.warn(
      `[slip-verifier] Primary CheckSlips unavailable (${primary.reason}) — falling back to Vision AI`,
    );

    const fallback = await verifyWithVisionAi({ bytes, mimeType });
    if (fallback.outcome === "not_a_bank_slip") {
      return {
        ok: false,
        status: "rejected",
        code: "not_a_bank_slip",
        message: fallback.message,
        verificationMethod: "vision_ai",
        usedFallback: true,
        fallbackReason,
        qrHash: qr?.hash ?? null,
        checkslipsId: null,
        extracted: emptyExtracted(),
        checks: {
          expectedAmount: targetAmount,
          amountMatched: false,
          receiverStatus: "skipped",
        },
      };
    }

    if (fallback.outcome === "unavailable") {
      return {
        ok: false,
        status: "rejected",
        code: "verification_unavailable",
        message: fallback.message,
        verificationMethod: "vision_ai",
        usedFallback: true,
        fallbackReason,
        qrHash: qr?.hash ?? null,
        checkslipsId: null,
        extracted: emptyExtracted(),
        checks: {
          expectedAmount: targetAmount,
          amountMatched: false,
          receiverStatus: "skipped",
        },
      };
    }

    extracted = fallback.extracted;
    verificationMethod = "vision_ai";
  }

  // Second-layer duplicate check against our DB using extracted trans_ref
  if (extracted.transRef) {
    const dup = await checkDuplicate({ transRef: extracted.transRef });
    if (dup.isDuplicate) {
      return {
        ok: false,
        status: "duplicate",
        code: "duplicate_slip",
        message: "สลิปนี้ถูกใช้งานไปแล้ว",
        verificationMethod,
        usedFallback,
        fallbackReason,
        qrHash: qr?.hash ?? null,
        checkslipsId,
        extracted,
        checks: {
          expectedAmount: targetAmount,
          amountMatched: false,
          receiverStatus: "skipped",
        },
      };
    }
  }

  // Cross-check amount (±0.01 THB) & flexible creditor name / last-4-digit check
  const amountMatched =
    extracted.amount !== null &&
    Math.abs(extracted.amount - targetAmount) <= 0.015;
  const receiverStatus = evaluateReceiverMatch(extracted, creditor);

  if (extracted.amount === null) {
    return {
      ok: false,
      status: "mismatch",
      code: "missing_amount",
      message: "ไม่พบยอดเงินบนสลิป กรุณาอัปโหลดรูปที่เห็นยอดเงินชัดเจน",
      verificationMethod,
      usedFallback,
      fallbackReason,
      qrHash: qr?.hash ?? null,
      checkslipsId,
      extracted,
      checks: {
        expectedAmount: targetAmount,
        amountMatched: false,
        receiverStatus,
      },
    };
  }

  if (!amountMatched) {
    return {
      ok: false,
      status: "mismatch",
      code: "amount_mismatch",
      message: `ยอดบนสลิป (฿${extracted.amount.toLocaleString("en-US", { minimumFractionDigits: extracted.amount % 1 ? 2 : 0, maximumFractionDigits: 2 })}) ไม่ตรงกับยอดที่ระบุ (฿${targetAmount.toLocaleString("en-US", { minimumFractionDigits: targetAmount % 1 ? 2 : 0, maximumFractionDigits: 2 })})`,
      verificationMethod,
      usedFallback,
      fallbackReason,
      qrHash: qr?.hash ?? null,
      checkslipsId,
      extracted,
      checks: {
        expectedAmount: targetAmount,
        amountMatched: false,
        receiverStatus,
      },
    };
  }

  if (receiverStatus === "mismatch") {
    return {
      ok: false,
      status: "mismatch",
      code: "receiver_mismatch",
      message: "ชื่อหรือเลขบัญชีผู้รับบนสลิปไม่ตรงกับข้อมูลของเจ้าหนี้ กรุณาตรวจสอบอีกครั้ง",
      verificationMethod,
      usedFallback,
      fallbackReason,
      qrHash: qr?.hash ?? null,
      checkslipsId,
      extracted,
      checks: {
        expectedAmount: targetAmount,
        amountMatched: true,
        receiverStatus: "mismatch",
      },
    };
  }

  return {
    ok: true,
    status: "verified",
    code: "verified",
    message:
      verificationMethod === "checkslips"
        ? "ตรวจสอบสลิปผ่าน CheckSlips เรียบร้อยแล้ว"
        : "ตรวจสอบรายละเอียดสลิปด้วย AI เรียบร้อยแล้ว",
    verificationMethod,
    usedFallback,
    fallbackReason,
    qrHash: qr?.hash ?? null,
    checkslipsId,
    extracted,
    checks: {
      expectedAmount: targetAmount,
      amountMatched: true,
      receiverStatus,
    },
  };
}

// ---------------------------------------------------------------------------
// Tamper-Proof HMAC Signing for Verified Slip Handoff -> /api/settlements
// ---------------------------------------------------------------------------
function slipSigningSecret(): string {
  const secret =
    process.env.AUTH_SECRET?.trim() || process.env.PROFILE_SYNC_TOKEN?.trim();
  if (!secret) throw new Error("missing_signing_secret");
  return `${secret}:ht-slip-verify:v1`;
}

export function signSlipVerificationToken(
  payload: Omit<SignedSlipPayload, "v" | "exp">,
): string {
  const full: SignedSlipPayload = {
    ...payload,
    v: 1,
    exp: Date.now() + SLIP_TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(full), "utf8").toString(
    "base64url",
  );
  const sig = crypto
    .createHmac("sha256", slipSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySlipVerificationToken(
  token: string | null | undefined,
): SignedSlipPayload | null {
  if (!token || typeof token !== "string") return null;
  const dot = token.indexOf(".");
  if (dot <= 0) return null;

  const encoded = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  if (!encoded || !sig) return null;

  try {
    const expected = crypto
      .createHmac("sha256", slipSigningSecret())
      .update(encoded)
      .digest("base64url");
    const sigBuf = Buffer.from(sig, "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    if (
      sigBuf.length !== expBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expBuf)
    ) {
      return null;
    }

    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as SignedSlipPayload;

    if (
      parsed.v !== 1 ||
      typeof parsed.exp !== "number" ||
      Date.now() > parsed.exp ||
      !parsed.userId ||
      !parsed.counterpartyId
    ) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}
