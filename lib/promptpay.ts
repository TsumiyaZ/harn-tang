/** PromptPay (EMVCo) payload builder for scannable QR codes. */

function tlv(tag: string, value: string): string {
  const length = value.length.toString().padStart(2, "0");
  return `${tag}${length}${value}`;
}

/** CRC-16/CCITT-FALSE as required by the EMVCo QR spec. */
function crc16(value: string): string {
  let crc = 0xffff;
  for (let index = 0; index < value.length; index += 1) {
    crc ^= value.charCodeAt(index) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/**
 * Build a PromptPay payload from a phone number, national ID or e-wallet ID.
 * Returns null when the identifier cannot be used by PromptPay.
 */
export function buildPromptPayPayload({
  promptPay,
  amount,
}: {
  promptPay: string;
  amount?: number;
}): string | null {
  const digits = (promptPay ?? "").replace(/\D/g, "");
  let account: string;

  if (digits.length === 10 && digits.startsWith("0")) {
    // Mobile number: 0812345678 -> 0066812345678
    account = tlv("01", `0066${digits.slice(1)}`);
  } else if (digits.length === 13) {
    // Thai national ID / tax ID
    account = tlv("02", digits);
  } else if (digits.length === 15) {
    // e-Wallet ID
    account = tlv("03", digits);
  } else {
    return null;
  }

  const hasAmount = typeof amount === "number" && amount > 0.004;
  const sanitizedAmount = hasAmount
    ? Math.min(amount, 999999999.99).toFixed(2)
    : "";

  let payload =
    tlv("00", "01") +
    tlv("01", hasAmount ? "12" : "11") +
    tlv("29", tlv("00", "A000000677010111") + account) +
    tlv("53", "764");

  if (hasAmount) payload += tlv("54", sanitizedAmount);

  payload += tlv("58", "TH") + "6304";
  return `${payload}${crc16(payload)}`;
}

const PROMPTPAY_AID = "A000000677010111";

function parseTlv(payload: string): Record<string, string> | null {
  const fields: Record<string, string> = {};
  let index = 0;

  while (index + 4 <= payload.length) {
    const tag = payload.slice(index, index + 2);
    const length = Number(payload.slice(index + 2, index + 4));
    if (!Number.isInteger(length) || index + 4 + length > payload.length) {
      return null;
    }
    fields[tag] = payload.slice(index + 4, index + 4 + length);
    index += 4 + length;
  }

  return index === payload.length ? fields : null;
}

function normalizeAccountId(type: string, value: string): string {
  const digits = value.replace(/\D/g, "");

  if (type === "01") {
    if (digits.startsWith("0066")) return `0${digits.slice(4)}`;
    if (digits.startsWith("66") && digits.length === 12) {
      return `0${digits.slice(2)}`;
    }
  }

  return digits;
}

export interface ScannedPromptPay {
  promptPayId: string;
  amount?: number;
  accountName?: string;
}

/**
 * Read a PromptPay account (and optional amount) out of an EMVCo QR payload.
 * Works with the QR images exported by Thai banking apps.
 */
export function parsePromptPayPayload(
  payload: string,
): ScannedPromptPay | null {
  const root = parseTlv(payload);
  if (!root) return null;

  const merchant = root["29"];
  if (!merchant) return null;

  const merchantFields = parseTlv(merchant);
  if (!merchantFields || merchantFields["00"] !== PROMPTPAY_AID) {
    return null;
  }

  const entry = (["01", "02", "03"] as const)
    .map((type) => [type, merchantFields[type]] as const)
    .find(([, value]) => Boolean(value));

  if (!entry) return null;

  const promptPayId = normalizeAccountId(entry[0], entry[1]);
  if (!promptPayId) return null;

  const amount = Number(root["54"]);
  const accountName = root["59"]?.trim();
  return {
    promptPayId,
    amount: Number.isFinite(amount) && amount > 0 ? amount : undefined,
    accountName: accountName || undefined,
  };
}
