import type { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { getSupabaseConfig } from "@/lib/supabase";
import {
  PAYMENT_QR_MAX_BYTES,
  isAllowedPaymentQrType,
  uploadPaymentQr,
} from "@/lib/supabase-storage";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const config = getSupabaseConfig();
  if (!config) {
    return Response.json(
      { error: "storage_not_configured" },
      { status: 503 },
    );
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
  if (!isAllowedPaymentQrType(file.type)) {
    return Response.json({ error: "unsupported_type" }, { status: 400 });
  }
  if (file.size <= 0 || file.size > PAYMENT_QR_MAX_BYTES) {
    return Response.json({ error: "file_too_large" }, { status: 400 });
  }

  try {
    const url = await uploadPaymentQr(config, session.sub, {
      bytes: await file.arrayBuffer(),
      type: file.type,
    });
    return Response.json({ url });
  } catch {
    return Response.json({ error: "upload_failed" }, { status: 502 });
  }
}
