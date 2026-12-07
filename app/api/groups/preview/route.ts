import type { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { previewGroupRecord } from "@/lib/app-data";

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const code = request.nextUrl.searchParams.get("code")?.trim() ?? "";
  if (!code) {
    return Response.json({ error: "missing_code" }, { status: 400 });
  }

  try {
    const group = await previewGroupRecord(session, code);
    if (!group) {
      return Response.json({ error: "group_not_found" }, { status: 404 });
    }
    return Response.json({ group });
  } catch {
    return Response.json({ error: "preview_failed" }, { status: 502 });
  }
}
