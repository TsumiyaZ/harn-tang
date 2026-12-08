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

