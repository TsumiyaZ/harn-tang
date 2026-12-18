import type { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { updateBillRecord, validateBillInput } from "@/lib/app-data";
import type { NewBillInput } from "@/lib/types";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ billId: string }> },
) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const { billId } = await context.params;
  let input: NewBillInput;
  try {
    input = (await request.json()) as NewBillInput;
  } catch {
    return Response.json({ error: "invalid_body" }, { status: 400 });
  }

  const problem = validateBillInput(input);
  if (problem) {
    return Response.json({ error: problem }, { status: 400 });
  }

  try {
    const bill = await updateBillRecord(session, billId, input);
    return Response.json({ bill });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "invalid_bill_id") {
      return Response.json({ error: "invalid_bill_id" }, { status: 400 });
    }
    if (message.includes("forbidden") || message.includes("42501")) {
      return Response.json({ error: "forbidden" }, { status: 403 });
    }
    return Response.json({ error: "update_bill_failed" }, { status: 502 });
  }
}
