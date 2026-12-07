import type { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { recordSettlement, type SettlementSlip } from "@/lib/app-data";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: { otherId?: string; amount?: number; slip?: SettlementSlip | null };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_body" }, { status: 400 });
  }

  const otherId = body.otherId?.trim() ?? "";
  const amount = Number(body.amount);
  if (!otherId || !Number.isFinite(amount) || amount <= 0) {
    return Response.json({ error: "invalid_settlement" }, { status: 400 });
  }

  try {
    const settled = await recordSettlement(session, {
      otherId,
      amount,
      slip: body.slip ?? null,
    });
    return Response.json({ settled });
  } catch {
    return Response.json({ error: "settlement_failed" }, { status: 502 });
  }
}
