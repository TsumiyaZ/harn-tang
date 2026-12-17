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

export type PromptPayIdKind = "mobile" | "national-id" | "ewallet";

function resolvePromptPayTarget(promptPay: string): {
  kind: PromptPayIdKind;
  subTag: "01" | "02" | "03";
  value: string;
  normalizedDigits: string;
} | null {
  const digits = (promptPay ?? "").replace(/\D/g, "");

  if (digits.length === 10 && digits.startsWith("0")) {
    // Mobile number: 0812345678 -> 0066812345678
    return {
      kind: "mobile",
      subTag: "01",
      value: `0066${digits.slice(1)}`,
      normalizedDigits: digits,
    };
  }
  if (digits.length === 11 && digits.startsWith("66")) {
    // International mobile format: +66812345678 -> 0066812345678
    return {
      kind: "mobile",
      subTag: "01",
      value: `00${digits}`,
      normalizedDigits: `0${digits.slice(2)}`,
    };
  }
  if (digits.length === 13) {
    // Thai national ID / tax ID
    return {
      kind: "national-id",
      subTag: "02",
      value: digits,
      normalizedDigits: digits,
    };
  }
  if (digits.length === 15) {
    // e-Wallet ID
    return {
      kind: "ewallet",
      subTag: "03",
      value: digits,
      normalizedDigits: digits,
    };
  }
  return null;
}

export function describePromptPayId(promptPay: string): PromptPayIdKind | null {
  return resolvePromptPayTarget(promptPay)?.kind ?? null;
}

export function formatPromptPayId(promptPay: string): string {
  const target = resolvePromptPayTarget(promptPay);
  if (!target) return (promptPay ?? "").trim();

  const digits = target.normalizedDigits;
  if (target.kind === "mobile") {
    return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
  }
  if (target.kind === "national-id") {
    return `${digits.slice(0, 1)}-${digits.slice(1, 5)}-${digits.slice(5, 10)}-${digits.slice(10, 12)}-${digits.slice(12)}`;
  }
  return digits.replace(/(\d{3})(?=\d)/g, "$1-");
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
  const target = resolvePromptPayTarget(promptPay);
  if (!target) return null;

  const account = tlv(target.subTag, target.value);
  const hasAmount =
    typeof amount === "number" && Number.isFinite(amount) && amount > 0.004;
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

