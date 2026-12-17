import type { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { createGroupRecord } from "@/lib/app-data";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: {
    name?: string;
    emoji?: string;
    location?: string;
    imageUrl?: string;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_body" }, { status: 400 });
  }

  const name = body.name?.trim() ?? "";
  if (!name) {
    return Response.json({ error: "missing_name" }, { status: 400 });
  }

  try {
    const group = await createGroupRecord(session, {
      name,
      emoji: body.emoji?.trim() || "🎉",
      location: body.location?.trim() || undefined,
      imageUrl: body.imageUrl?.trim() || undefined,
    });
    return Response.json({ group });
  } catch {
    return Response.json({ error: "create_group_failed" }, { status: 502 });
  }
}
