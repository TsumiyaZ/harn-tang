import type { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { joinGroupRecord } from "@/lib/app-data";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: { code?: string };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_body" }, { status: 400 });
  }

  const code = body.code?.trim() ?? "";
  if (!code) {
    return Response.json({ error: "missing_code" }, { status: 400 });
  }

  try {
    const group = await joinGroupRecord(session, code);
    if (!group) {
      return Response.json({ error: "group_not_found" }, { status: 404 });
    }
    return Response.json({ group });
  } catch {
    return Response.json({ error: "join_group_failed" }, { status: 502 });
  }
}
