import type { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import {
  RECEIPT_MAX_BYTES,
  ReceiptScanError,
  getGeminiConfig,
  isAllowedReceiptType,
  scanReceiptImage,
} from "@/lib/receipt-scan";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!getGeminiConfig()) {
    return Response.json({ error: "ai_not_configured" }, { status: 503 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "invalid_body" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return Response.json({ error: "missing_file" }, { status: 400 });
  }
  if (!isAllowedReceiptType(file.type)) {
    return Response.json({ error: "unsupported_type" }, { status: 400 });
  }
  if (file.size <= 0 || file.size > RECEIPT_MAX_BYTES) {
    return Response.json({ error: "file_too_large" }, { status: 400 });
  }

  try {
    const receipt = await scanReceiptImage({
      bytes: await file.arrayBuffer(),
      mimeType: file.type,
    });
    return Response.json({ receipt });
  } catch (error) {
    if (error instanceof ReceiptScanError) {
      return Response.json({ error: error.code }, { status: error.status });
    }
    return Response.json({ error: "scan_failed" }, { status: 502 });
  }
}
