import type { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { recordSettlement, type SettlementSlip } from "@/lib/app-data";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  let body: {
    otherId?: string;
    amount?: number;
    slip?: SettlementSlip | null;
    billId?: string;
  };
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
      billId: typeof body.billId === "string" ? body.billId.trim() : undefined,
    });
    return Response.json({ settled });
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (code === "duplicate_slip") {
      return Response.json(
        { error: "duplicate_slip", message: "สลิปนี้ถูกใช้งานไปแล้ว" },
        { status: 409 },
      );
    }
    if (code === "invalid_slip_verification") {
      return Response.json(
        {
          error: "invalid_slip_verification",
          message: "ข้อมูลตรวจสอบสลิปหมดอายุหรือไม่ถูกต้อง กรุณาอัปโหลดสลิปใหม่",
        },
        { status: 400 },
      );
    }
    if (code === "slip_amount_mismatch") {
      return Response.json(
        {
          error: "slip_amount_mismatch",
          message: "ยอดเงินที่ระบุไม่ตรงกับยอดบนสลิปที่ตรวจสอบแล้ว",
        },
        { status: 400 },
      );
    }
    return Response.json({ error: "settlement_failed" }, { status: 502 });
  }
}
