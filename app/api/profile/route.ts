import type { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { updateProfileRecord } from "@/lib/app-data";

export async function PATCH(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: {
    name?: string;
    promptPay?: string;
    bankId?: string;
    bank?: string;
    accountNumber?: string;
    accountName?: string;
    qrImage?: string;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_body" }, { status: 400 });
  }

  try {
    const result = await updateProfileRecord(session, body);
    return Response.json(result);
  } catch {
    return Response.json({ error: "update_profile_failed" }, { status: 502 });
  }
}
