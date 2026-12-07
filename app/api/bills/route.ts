import type { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { addBillRecord, validateBillInput } from "@/lib/app-data";
import type { NewBillInput } from "@/lib/types";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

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
    const bill = await addBillRecord(session, input);
    return Response.json({ billId: bill.id, bill });
  } catch {
    return Response.json({ error: "add_bill_failed" }, { status: 502 });
  }
}
