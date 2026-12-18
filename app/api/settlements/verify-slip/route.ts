import type { NextRequest } from "next/server";
import { getSession } from "@/lib/session";
import { checkSlipDuplicate, loadAppState } from "@/lib/app-data";
import { billDebts, pairBalances } from "@/lib/finance";
import {
  SLIP_MAX_BYTES,
  isAllowedSlipType,
  signSlipVerificationToken,
  verifyTransferSlip,
  type SlipCreditorInfo,
} from "@/lib/slip-verifier";
import { getSupabaseConfig, isProfileStoreConfigured } from "@/lib/supabase";
import { uploadMediaImage } from "@/lib/supabase-storage";

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!isProfileStoreConfigured()) {
    return Response.json({ error: "store_not_configured" }, { status: 503 });
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return Response.json({ error: "invalid_body" }, { status: 400 });
  }

  const file = form.get("file");
  const otherId = String(form.get("otherId") ?? "").trim();
  const billId = String(form.get("billId") ?? "").trim() || undefined;
  const expectedAmount = Number(form.get("expectedAmount"));

  if (!(file instanceof File)) {
    return Response.json({ error: "missing_file" }, { status: 400 });
  }
  if (!isAllowedSlipType(file.type)) {
    return Response.json(
      { error: "unsupported_type", message: "รองรับเฉพาะไฟล์ JPG, PNG หรือ WEBP" },
      { status: 400 },
    );
  }
  if (file.size <= 0 || file.size > SLIP_MAX_BYTES) {
    return Response.json(
      { error: "file_too_large", message: "ไฟล์รูปสลิปใหญ่เกินไป (ไม่เกิน 5 MB)" },
      { status: 400 },
    );
  }
  if (!otherId || otherId === session.sub) {
    return Response.json({ error: "invalid_counterparty" }, { status: 400 });
  }
  if (!Number.isFinite(expectedAmount) || expectedAmount <= 0) {
    return Response.json({ error: "invalid_amount" }, { status: 400 });
  }

  try {
    const state = await loadAppState(session);
    const other = state.members.find((member) => member.id === otherId);
    if (!other) {
      return Response.json({ error: "unknown_member" }, { status: 404 });
    }

    const matchedBillDebt = billId
      ? billDebts(state.ledger, session.sub).find(
          (row) => row.billId === billId && row.memberId === otherId,
        )
      : undefined;
    const pair = matchedBillDebt
      ? undefined
      : pairBalances(state.ledger, session.sub).find(
          (row) => row.memberId === otherId,
        );
    const paying = (matchedBillDebt?.amount ?? pair?.amount ?? -1) < 0;

    // Identify the transfer recipient (creditor) depending on debt direction.
    const creditor: SlipCreditorInfo = paying
      ? {
          name: other.name,
          accountName: other.payment?.accountName,
          accountNumber: other.payment?.accountNumber,
          promptPay: other.payment?.promptPay,
          bankId: other.payment?.bankId,
          bankName: other.payment?.bank,
        }
      : {
          name: state.profile.name,
          accountName: state.paymentProfile.accountName,
          accountNumber: state.paymentProfile.accountNumber,
          promptPay: state.paymentProfile.promptPay,
          bankId: state.paymentProfile.bankId,
          bankName: state.paymentProfile.bank,
        };

    const arrayBuffer = await file.arrayBuffer();
    const bytes = Buffer.from(arrayBuffer);

    const result = await verifyTransferSlip({
      bytes,
      mimeType: file.type,
      expectedAmount,
      creditor,
      checkDuplicate: checkSlipDuplicate,
    });

    // Only store the slip & issue a signed verification token when the slip is
    // genuine and not a duplicate (verified or minor mismatch the user can fix).
    let slipUrl: string | null = null;
    let verificationToken: string | null = null;

    if (
      (result.status === "verified" || result.status === "mismatch") &&
      result.verificationMethod
    ) {
      const config = getSupabaseConfig();
      if (config) {
        try {
          slipUrl = await uploadMediaImage(config, "slips", session.sub, {
            bytes: arrayBuffer,
            type: file.type,
          });
        } catch (uploadError) {
          console.warn(
            "[slip-verifier] Storage upload warning:",
            uploadError instanceof Error ? uploadError.message : "upload_failed",
          );
        }
      }

      verificationToken = signSlipVerificationToken({
        userId: session.sub,
        counterpartyId: otherId,
        slipUrl,
        qrHash: result.qrHash,
        transRef: result.extracted.transRef,
        amount: result.extracted.amount,
        expectedAmount: result.checks.expectedAmount,
        senderName: result.extracted.senderName,
        receiverName: result.extracted.receiverName,
        receiverAccount: result.extracted.receiverAccount,
        transactionDate: result.extracted.transactionDate,
        verificationMethod: result.verificationMethod,
        status: result.status === "verified" ? "verified" : "warning",
        checkslipsId: result.checkslipsId,
      });
    }

    return Response.json({
      ok: result.ok,
      status: result.status,
      code: result.code,
      message: result.message,
      verificationMethod: result.verificationMethod,
      usedFallback: result.usedFallback,
      slipUrl,
      verificationToken,
      extracted: result.extracted,
      checks: result.checks,
    });
  } catch (error) {
    console.error("[verify-slip] unexpected error:", error);
    return Response.json(
      {
        error: "verification_failed",
        message: "เกิดข้อผิดพลาดในการตรวจสอบสลิป กรุณาลองใหม่อีกครั้ง",
      },
      { status: 502 },
    );
  }
}
