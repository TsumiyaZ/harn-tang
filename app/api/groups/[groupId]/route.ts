import type { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { leaveGroupRecord, updateGroupRecord } from "@/lib/app-data";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ groupId: string }> },
) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const { groupId } = await context.params;
  let body: { name?: unknown; emoji?: unknown; imageUrl?: unknown };
  try {
    body = (await request.json()) as {
      name?: unknown;
      emoji?: unknown;
      imageUrl?: unknown;
    };
  } catch {
    return Response.json({ error: "invalid_body" }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const emoji = typeof body.emoji === "string" ? body.emoji.trim() || "🎉" : "🎉";
  const imageUrl =
    typeof body.imageUrl === "string" ? body.imageUrl.trim() : null;

  if (!name) {
    return Response.json({ error: "missing_name" }, { status: 400 });
  }

  try {
    const group = await updateGroupRecord(session, groupId, {
      name,
      emoji,
      imageUrl,
    });
    return Response.json({ group });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "invalid_group_id") {
      return Response.json({ error: "invalid_group_id" }, { status: 400 });
    }
    return Response.json({ error: "update_group_failed" }, { status: 502 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ groupId: string }> },
) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const { groupId } = await context.params;
  try {
    const result = await leaveGroupRecord(session, groupId);
    return Response.json(result);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "unsettled_group_debts") {
      return Response.json(
        {
          error: "unsettled_group_debts",
          message: "ยังมีบิลค้างชำระในกลุ่มนี้ กรุณาเคลียร์ยอดก่อนออกจากกลุ่ม",
        },
        { status: 409 },
      );
    }
    if (code === "invalid_group_id") {
      return Response.json({ error: "invalid_group_id" }, { status: 400 });
    }
    return Response.json({ error: "leave_group_failed" }, { status: 502 });
  }
}
