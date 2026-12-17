import { round2 } from "@/lib/utils";

export const RECEIPT_MAX_BYTES = 10 * 1024 * 1024;
export const RECEIPT_ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;

export const ALLOWED_BILL_ICONS = [
  "receipt_long",
  "restaurant",
  "local_bar",
  "hotel",
  "directions_car",
  "home",
  "shopping_bag",
  "local_gas_station",
] as const;

export type AllowedBillIcon = (typeof ALLOWED_BILL_ICONS)[number];

export interface ScannedReceiptItem {
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface ScannedReceipt {
  title: string;
  icon: AllowedBillIcon;
  items: ScannedReceiptItem[];
  vatPercent: number;
  servicePercent: number;
  receiptTotal: number | null;
  note: string;
}

interface RawGeminiReceipt {
  isReceipt?: boolean;
  title?: string;
  icon?: string;
  items?: Array<{
    name?: string;
    quantity?: number;
    unitPrice?: number;
  }>;
  vatPercent?: number;
  servicePercent?: number;
  receiptTotal?: number;
  note?: string;
}

export class ReceiptScanError extends Error {
  code:
    | "ai_not_configured"
    | "not_a_receipt"
    | "no_items_found"
    | "rate_limited"
    | "scan_failed";
  status: number;

  constructor(
    code: ReceiptScanError["code"],
    status: number,
    message?: string,
  ) {
    super(message ?? code);
    this.code = code;
    this.status = status;
  }
}

export function isAllowedReceiptType(type: string): boolean {
  return (RECEIPT_ALLOWED_TYPES as readonly string[]).includes(
    type.toLowerCase(),
  );
}

const GEMINI_TIMEOUT_MS = 35_000;

const RECEIPT_PROMPT = `You are a receipt extraction assistant for a Thai bill-splitting app called Harn-Tang.
Analyze the attached image and extract the bill items accurately.

Rules:
1. If the image is NOT a receipt, bill, invoice, or order slip, set "isReceipt": false and return an empty "items" array.
2. "title": short merchant/restaurant name or meal description in the receipt's language (Thai or English), max 50 characters.
3. "icon": choose the single best category icon from: ${ALLOWED_BILL_ICONS.join(", ")}.
4. "items": list every purchased line item (food, drink, product, paid add-on) with price > 0:
   - "name": clean item name (keep Thai/English text readable; drop internal SKU codes unless needed).
   - "quantity": positive number (usually integer >= 1; default 1 if omitted).
   - "unitPrice": price PER SINGLE UNIT BEFORE bill-level VAT/Service Charge, so that quantity * unitPrice equals that line's pre-tax amount. Watch out for Thai receipts that print the line total on the right (e.g. "2 ชาไทย 120.00" means quantity=2, unitPrice=60).
   - Do NOT include Subtotal, Total, Grand Total, Net Total, VAT, Service Charge, Cash, Change, PromptPay, Card payment, or 0-baht modifiers/notes as items.
   - If an item has an explicit item-level discount, subtract it from that item's unitPrice.
5. "vatPercent" and "servicePercent":
   - Set "vatPercent" > 0 ONLY when VAT is ADDED ON TOP of the item prices (VAT-excluded / ++ receipt).
   - Many Thai receipts already include VAT in item prices ("VAT Included" / "ราคารวมภาษีมูลค่าเพิ่มแล้ว") and print VAT only as a tax breakdown; in that case set "vatPercent" to 0 so VAT is NOT double-counted.
   - Set "servicePercent" > 0 ONLY when Service Charge is ADDED ON TOP of the item prices.
6. "receiptTotal": the final grand total printed on the receipt (0 if not visible).
7. "note": short helpful Thai note if there is a bill-wide discount, rounding, or VAT-included detail; otherwise "".`;

const RECEIPT_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    isReceipt: { type: "BOOLEAN" },
    title: { type: "STRING" },
    icon: { type: "STRING", enum: [...ALLOWED_BILL_ICONS] },
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          quantity: { type: "NUMBER" },
          unitPrice: { type: "NUMBER" },
        },
        required: ["name", "quantity", "unitPrice"],
      },
    },
    vatPercent: { type: "NUMBER" },
    servicePercent: { type: "NUMBER" },
    receiptTotal: { type: "NUMBER" },
    note: { type: "STRING" },
  },
  required: [
    "isReceipt",
    "title",
    "icon",
    "items",
    "vatPercent",
    "servicePercent",
    "receiptTotal",
    "note",
  ],
};

function clampPercent(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return round2(Math.min(num, 100));
}

function normalizeIcon(value: unknown): AllowedBillIcon {
  if (
    typeof value === "string" &&
    (ALLOWED_BILL_ICONS as readonly string[]).includes(value)
  ) {
    return value as AllowedBillIcon;
  }
  return "restaurant";
}

export function sanitizeScannedReceipt(raw: RawGeminiReceipt): ScannedReceipt {
  if (raw.isReceipt === false) {
    throw new ReceiptScanError("not_a_receipt", 422);
  }

  const items: ScannedReceiptItem[] = [];
  for (const row of raw.items ?? []) {
    if (items.length >= 100) break;
    const name = typeof row?.name === "string" ? row.name.trim() : "";
    const rawQty = Number(row?.quantity);
    const quantity =
      Number.isFinite(rawQty) && rawQty > 0 ? round2(rawQty) : 1;
    const rawPrice = Number(row?.unitPrice);
    if (!name || !Number.isFinite(rawPrice) || rawPrice <= 0) continue;

    items.push({
      name: name.slice(0, 120),
      quantity,
      unitPrice: round2(rawPrice),
    });
  }

  if (items.length === 0) {
    throw new ReceiptScanError("no_items_found", 422);
  }

  let vatPercent = clampPercent(raw.vatPercent);
  let servicePercent = clampPercent(raw.servicePercent);

  const rawTotal = Number(raw.receiptTotal);
  const receiptTotal =
    Number.isFinite(rawTotal) && rawTotal > 0 ? round2(rawTotal) : null;

  // Guard against double-counting VAT/Service on Thai VAT-included receipts:
  // if the raw item subtotal already matches the printed receipt total closely,
  // tax was already baked into the item prices.
  if (receiptTotal !== null && (vatPercent > 0 || servicePercent > 0)) {
    const subtotal = round2(
      items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0),
    );
    const withTax = round2(
      subtotal * (1 + (vatPercent + servicePercent) / 100),
    );
    const diffNoTax = Math.abs(subtotal - receiptTotal);
    const diffWithTax = Math.abs(withTax - receiptTotal);

    if (diffNoTax <= 1 && diffNoTax < diffWithTax) {
      vatPercent = 0;
      servicePercent = 0;
    }
  }

  const title =
    typeof raw.title === "string" && raw.title.trim()
      ? raw.title.trim().slice(0, 80)
      : "บิลจากใบเสร็จ";

  const note =
    typeof raw.note === "string" ? raw.note.trim().slice(0, 200) : "";

  return {
    title,
    icon: normalizeIcon(raw.icon),
    items,
    vatPercent,
    servicePercent,
    receiptTotal,
    note,
  };
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string; thought?: boolean }>;
    };
  }>;
}

async function callGeminiModel({
  apiKey,
  model,
  mimeType,
  base64Data,
}: {
  apiKey: string;
  model: string;
  mimeType: string;
  base64Data: string;
}): Promise<{ ok: true; data: GeminiResponse } | { ok: false; status: number }> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: RECEIPT_PROMPT },
            {
              inline_data: {
                mime_type: mimeType,
                data: base64Data,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: "application/json",
        responseSchema: RECEIPT_RESPONSE_SCHEMA,
      },
    }),
    signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
    cache: "no-store",
  });

  if (!response.ok) {
    return { ok: false, status: response.status };
  }

  const data = (await response.json()) as GeminiResponse;
  return { ok: true, data };
}

export interface GeminiConfig {
  apiKey: string;
  model: string;
}

export function getGeminiConfig(): GeminiConfig | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim().replace(/^models\//, "");
  if (!apiKey || !model) return null;
  return { apiKey, model };
}

export async function scanReceiptImage({
  bytes,
  mimeType,
}: {
  bytes: ArrayBuffer;
  mimeType: string;
}): Promise<ScannedReceipt> {
  const config = getGeminiConfig();
  if (!config) {
    throw new ReceiptScanError("ai_not_configured", 503);
  }

  const base64Data = Buffer.from(bytes).toString("base64");
  const result = await callGeminiModel({
    apiKey: config.apiKey,
    model: config.model,
    mimeType,
    base64Data,
  });

  if (!result.ok) {
    if (result.status === 429) {
      throw new ReceiptScanError("rate_limited", 429);
    }
    throw new ReceiptScanError("scan_failed", 502);
  }

  const text = result.data.candidates?.[0]?.content?.parts
    ?.filter((part) => !part.thought)
    .map((part) => part.text ?? "")
    .join("")
    .trim();

  if (!text) {
    throw new ReceiptScanError("scan_failed", 502);
  }

  let parsed: RawGeminiReceipt;
  try {
    const cleaned = text
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "");
    parsed = JSON.parse(cleaned) as RawGeminiReceipt;
  } catch {
    throw new ReceiptScanError("scan_failed", 502);
  }

  return sanitizeScannedReceipt(parsed);
}
