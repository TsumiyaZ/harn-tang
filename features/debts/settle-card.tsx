"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Loader2,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import type { Member, PaymentProfile, VerificationMethod } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { MoneyInput } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import {
  PromptPayQr,
  downloadPromptPayQrPng,
} from "@/components/ui/promptpay-qr";
import { useToast } from "@/components/ui/toast";
import { compressImageFile } from "@/lib/image-upload";
import { buildPromptPayPayload, formatPromptPayId } from "@/lib/promptpay";
import { cn, thb } from "@/lib/utils";
import type { SettlementSlip } from "@/lib/app-data";

type ChannelTab = "qr" | "account";
type QrMode = "dynamic" | "uploaded";

interface VerifySlipApiResponse {
  ok: boolean;
  status: "verified" | "mismatch" | "duplicate" | "rejected";
  code: string;
  message: string;
  verificationMethod: VerificationMethod | null;
  usedFallback: boolean;
  slipUrl: string | null;
  verificationToken: string | null;
  extracted: {
    amount: number | null;
    transRef: string | null;
    senderName: string | null;
    receiverName: string | null;
    receiverAccount: string | null;
    transactionDate: string | null;
  };
  checks: {
    expectedAmount: number;
    amountMatched: boolean;
    receiverStatus: "matched" | "mismatch" | "skipped";
  };
}

const SLIP_CLIENT_MAX_BYTES = 5 * 1024 * 1024;

export function SettleCard({
  other,
  balance,
  billId,
  groupName,
  paymentProfile,
  onSettle,
  embedded = false,
}: {
  other: Member;
  balance: number;
  billId?: string;
  groupName?: string;
  paymentProfile: PaymentProfile;
  onSettle: (amount: number, slip: SettlementSlip | null) => Promise<void>;
  embedded?: boolean;
}) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const qrSvgRef = useRef<SVGSVGElement | null>(null);
  const paying = balance < 0;
  const due = Math.abs(balance);
  const [amount, setAmount] = useState(String(due));
  const [slip, setSlip] = useState<SettlementSlip | null>(null);
  const [slipPreviewUrl, setSlipPreviewUrl] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [verification, setVerification] =
    useState<VerifySlipApiResponse | null>(null);
  const [tab, setTab] = useState<ChannelTab>("qr");
  const [qrMode, setQrMode] = useState<QrMode>("dynamic");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Clean up local object URL when replaced or unmounted.
  useEffect(() => {
    return () => {
      if (slipPreviewUrl) URL.revokeObjectURL(slipPreviewUrl);
    };
  }, [slipPreviewUrl]);

  const recipient = paying ? other.payment : paymentProfile;
  const promptPayId = recipient?.promptPay?.trim() ?? "";
  const accountNumber = recipient?.accountNumber?.trim() ?? "";
  const qrUrl = recipient?.qrImage?.trim() ?? "";
  const bankName = recipient?.bank?.trim() || "ไม่ระบุธนาคาร";
  const accountName = paying
    ? recipient?.accountName?.trim() || other.name
    : recipient?.accountName?.trim() || "คุณ";

  const parsedAmount = Number(amount);
  const isAmountValid =
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0.004 &&
    parsedAmount <= due + 0.004;
  const qrAmount = isAmountValid ? Math.round(parsedAmount * 100) / 100 : due;
  const isPartialAmount = qrAmount < due - 0.004;

  const dynamicPayload = useMemo(
    () => buildPromptPayPayload({ promptPay: promptPayId, amount: qrAmount }),
    [promptPayId, qrAmount],
  );

  const hasDynamicQr = Boolean(dynamicPayload);
  const hasUploadedQr = Boolean(qrUrl);
  const hasQr = hasDynamicQr || hasUploadedQr;
  const hasAccount = Boolean(promptPayId || accountNumber);
  const hasChannel = hasQr || hasAccount;
  const showTabs = hasQr && hasAccount;
  const activeTab: ChannelTab =
    hasQr && hasAccount ? tab : hasQr ? "qr" : "account";
  const activeQrMode: QrMode =
    hasDynamicQr && hasUploadedQr
      ? qrMode
      : hasDynamicQr
        ? "dynamic"
        : "uploaded";
  const recipientLabel = paying ? other.name : "คุณ";
  const formattedPromptPay = promptPayId ? formatPromptPayId(promptPayId) : "";
  const copyablePromptPay = hasDynamicQr
    ? promptPayId.replace(/\D/g, "")
    : promptPayId;

  // Live amount comparison so editing the amount input (or tapping "ปรับยอดตามสลิป")
  // immediately reflects without re-spending CheckSlips quota.
  const slipAmount = verification?.extracted.amount ?? null;
  const liveAmountMatched =
    verification && slipAmount !== null && isAmountValid
      ? Math.abs(slipAmount - qrAmount) <= 0.015
      : Boolean(verification?.checks.amountMatched);

  const liveSlipState:
    | "none"
    | "verifying"
    | "verified"
    | "warning"
    | "blocked" = useMemo(() => {
    if (verifying) return "verifying";
    if (!verification) return "none";
    if (
      verification.status === "duplicate" ||
      verification.status === "rejected"
    ) {
      return "blocked";
    }
    if (!liveAmountMatched || slipAmount === null) {
      return "blocked";
    }
    if (verification.checks.receiverStatus === "mismatch") {
      return "warning";
    }
    return "verified";
  }, [verifying, verification, liveAmountMatched, slipAmount]);

  const canAutoAdjustAmount =
    Boolean(verification) &&
    verification?.status !== "duplicate" &&
    verification?.status !== "rejected" &&
    slipAmount !== null &&
    !liveAmountMatched &&
    slipAmount > 0.004 &&
    slipAmount <= due + 0.004;

  const canSubmit =
    !saving && !verifying && liveSlipState !== "blocked" && isAmountValid;

  function clearSlip() {
    setSlip(null);
    setVerification(null);
    setSlipPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (inputRef.current) inputRef.current.value = "";
  }

  async function copyValue(key: string, value: string) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast("คัดลอกแล้ว");
      setTimeout(
        () => setCopiedKey((current) => (current === key ? null : current)),
        1800,
      );
    } catch {
      toast("คัดลอกไม่สำเร็จ ลองคัดลอกด้วยมืออีกครั้ง", "error");
    }
  }

  async function downloadQr() {
    const safeName =
      accountName
        .replace(/[^\p{L}\p{N}_-]+/gu, "-")
        .replace(/^-+|-+$/g, "") || "recipient";

    if (activeQrMode === "dynamic") {
      const svg = qrSvgRef.current;
      if (!svg) return;
      try {
        await downloadPromptPayQrPng({
          svg,
          filename: `promptpay-qr-${safeName}-${qrAmount.toFixed(2)}.png`,
          recipientName: accountName,
          promptPayDisplay: formattedPromptPay,
          amountLabel: thb(qrAmount, { decimals: true }),
        });
        toast("บันทึกรูป PromptPay QR แล้ว");
      } catch {
        toast("บันทึกรูปไม่สำเร็จ ลองแคปหน้าจอแทน", "error");
      }
      return;
    }

    if (!qrUrl) return;
    try {
      const response = await fetch(qrUrl, { cache: "no-store" });
      if (!response.ok) throw new Error("download_failed");
      const blob = await response.blob();
      const extension =
        blob.type === "image/jpeg"
          ? "jpg"
          : blob.type === "image/webp"
            ? "webp"
            : "png";
      const href = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = href;
      link.download = `promptpay-qr-${safeName}.${extension}`;
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(href);
      toast("บันทึกรูป QR แล้ว");
    } catch {
      toast("บันทึกรูปไม่สำเร็จ แตะค้างที่รูปเพื่อบันทึกแทน", "error");
    }
  }

  async function onSlipChange(file: File | undefined) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type.toLowerCase())) {
      toast("รองรับเฉพาะไฟล์ JPG, PNG หรือ WEBP", "error");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    // Preserve original pixel sharpness for Mini-QR decoding unless over 4.5 MB.
    const prepared =
      file.size > 4_500_000
        ? await compressImageFile(file, {
            maxDimension: 1800,
            quality: 0.92,
            thresholdBytes: 4_200_000,
          })
        : file;

    if (prepared.size > SLIP_CLIENT_MAX_BYTES) {
      toast("ไฟล์ใหญ่เกินไป กรุณาใช้รูปไม่เกิน 5 MB", "error");
      if (inputRef.current) inputRef.current.value = "";
      return;
    }

    const preview = URL.createObjectURL(prepared);
    setSlipPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return preview;
    });
    setVerification(null);
    setSlip(null);
    setVerifying(true);

    try {
      const form = new FormData();
      form.append("file", prepared);
      form.append("otherId", other.id);
      if (billId) form.append("billId", billId);
      form.append("expectedAmount", qrAmount.toFixed(2));

      const response = await fetch("/api/settlements/verify-slip", {
        method: "POST",
        body: form,
        cache: "no-store",
      });

      const data = (await response.json().catch(() => null)) as
        | VerifySlipApiResponse
        | { error?: string; message?: string }
        | null;

      if (!response.ok || !data || !("status" in data)) {
        const msg =
          (data && "message" in data && data.message) ||
          "ตรวจสอบสลิปไม่สำเร็จ กรุณาลองใหม่";
        toast(msg, "error");
        clearSlip();
        return;
      }

      setVerification(data);

      if (data.status === "duplicate") {
        toast("สลิปนี้ถูกใช้งานไปแล้ว", "error");
        return;
      }

      if (data.status === "rejected") {
        toast(data.message, "error");
        return;
      }

      if (data.verificationToken) {
        setSlip({
          name: file.name,
          url: data.slipUrl ?? undefined,
          verificationToken: data.verificationToken,
        });
      }

      if (data.status === "verified") {
        toast(data.message, "success");
      } else {
        toast(data.message, "info");
      }
    } catch {
      toast("เชื่อมต่อระบบตรวจสลิปไม่สำเร็จ กรุณาลองใหม่", "error");
      clearSlip();
    } finally {
      setVerifying(false);
    }
  }

  async function confirm() {
    if (saving || verifying) return;
    const value = Number(amount);
    if (!(value > 0)) {
      toast("ใส่จำนวนเงินก่อนยืนยัน", "error");
      return;
    }
    if (value > due + 0.004) {
      toast(`ยอดนี้มากกว่าหนี้ที่ค้างอยู่ (${thb(due)})`, "error");
      return;
    }
    if (liveSlipState === "blocked") {
      toast(
        verification?.status === "duplicate"
          ? "สลิปนี้ถูกใช้งานไปแล้ว กรุณาใช้สลิปใหม่"
          : "กรุณาตรวจสอบสลิปหรือปรับยอดเงินให้ตรงก่อนยืนยัน",
        "error",
      );
      return;
    }

    setSaving(true);
    try {
      await onSettle(value, slip);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className={cn(
        "space-y-5",
        !embedded &&
          "rounded-2xl border border-border-subtle bg-surface-container-lowest p-5 md:p-6",
      )}
    >
      {embedded ? (
        <div className="flex flex-col items-center gap-0.5 text-center">
          <p className="money tabular-nums text-display-lg-mobile font-bold text-text-primary sm:text-display-lg">
            {thb(due, { decimals: due % 1 !== 0 })}
          </p>
          <p className="text-label-sm text-text-muted">
            {paying
              ? "เลือกจ่ายเต็มจำนวนหรือแบ่งจ่ายบางส่วนได้"
              : "ให้เพื่อนสแกน QR แล้วกดยืนยันเมื่อได้รับเงิน"}
          </p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-1 border-b border-border-subtle pb-5 text-center">
          <span className="rounded-full bg-surface-container-low px-3 py-1 text-label-sm font-medium text-on-surface-variant">
            {groupName ? `${groupName} · ชำระหนี้` : "ชำระหนี้"}
          </span>
          <h2 className="mt-1 text-headline-sm text-text-primary">
            {paying ? `โอนจ่ายให้ ${other.name}` : `รับเงินจาก ${other.name}`}
          </h2>
          <p className="money tabular-nums text-display-lg font-bold text-text-primary">
            {thb(due, { decimals: due % 1 !== 0 })}
          </p>
          <p className="text-label-md text-text-muted">
            {paying
              ? "เลือกจ่ายเต็มจำนวนหรือแบ่งจ่ายบางส่วนได้"
              : "ให้เพื่อนสแกน QR แล้วกดยืนยันเมื่อได้รับเงิน"}
          </p>
        </div>
      )}

      {hasChannel ? (
        <div className="space-y-4">
          {showTabs ? (
            <div
              role="tablist"
              aria-label="ช่องทางการโอน"
              className="grid grid-cols-2 gap-1 rounded-xl bg-surface-container-low p-1"
            >
              <TabButton
                active={activeTab === "qr"}
                icon="qr_code_2"
                onClick={() => setTab("qr")}
              >
                สแกน QR Code
              </TabButton>
              <TabButton
                active={activeTab === "account"}
                icon="account_balance"
                onClick={() => setTab("account")}
              >
                บัญชี / พร้อมเพย์
              </TabButton>
            </div>
          ) : null}

          {activeTab === "qr" ? (
            <div className="space-y-3">
              {hasDynamicQr && hasUploadedQr ? (
                <div className="flex items-center justify-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setQrMode("dynamic")}
                    className={cn(
                      "press ring-focus inline-flex min-h-10 items-center gap-1 rounded-full border px-3 text-label-sm font-semibold transition-colors md:min-h-8",
                      activeQrMode === "dynamic"
                        ? "border-primary/40 bg-primary-fixed text-primary"
                        : "border-border-subtle bg-surface-container-lowest text-on-surface-variant hover:text-text-primary",
                    )}
                  >
                    <Icon name="bolt" size={14} />
                    PromptPay ระบุยอด
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrMode("uploaded")}
                    className={cn(
                      "press ring-focus inline-flex min-h-10 items-center gap-1 rounded-full border px-3 text-label-sm font-semibold transition-colors md:min-h-8",
                      activeQrMode === "uploaded"
                        ? "border-primary/40 bg-primary-fixed text-primary"
                        : "border-border-subtle bg-surface-container-lowest text-on-surface-variant hover:text-text-primary",
                    )}
                  >
                    <Icon name="image" size={14} />
                    รูป QR ที่อัปโหลด
                  </button>
                </div>
              ) : null}

              {activeQrMode === "dynamic" && dynamicPayload ? (
                <div className="mx-auto max-w-xs overflow-hidden rounded-2xl border border-border-subtle bg-white">
                  <div className="flex items-center justify-between gap-2 bg-[#113566] px-4 py-2.5 text-white">
                    <div className="flex items-center gap-1.5">
                      <Icon name="qr_code_2" size={16} />
                      <span className="text-label-sm font-bold tracking-wide">
                        THAI QR · PromptPay
                      </span>
                    </div>
                    <span className="rounded-full bg-white/15 px-2 py-0.5 text-[11px] font-semibold text-blue-100">
                      ระบุยอดอัตโนมัติ
                    </span>
                  </div>

                  <div className="flex flex-col items-center px-4 pb-4 pt-3">
                    <PromptPayQr
                      payload={dynamicPayload}
                      svgRef={qrSvgRef}
                      size={196}
                      label={`PromptPay QR ${accountName} ${thb(qrAmount, { decimals: true })}`}
                      className="w-48 rounded-none border-0 p-1.5 shadow-none"
                    />

                    <div className="mt-2 w-full border-t border-slate-100 pt-2.5 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        <p className="money tabular-nums text-headline-sm font-bold text-[#1d4ed8]">
                          {thb(qrAmount, { decimals: true })}
                        </p>
                        {isPartialAmount ? (
                          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-[#1d4ed8]">
                            บางส่วน
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-0.5 truncate text-label-md font-semibold text-slate-900">
                        {accountName}
                      </p>
                      <p className="money tabular-nums text-label-sm text-slate-500">
                        พร้อมเพย์ {formattedPromptPay}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="mx-auto grid max-w-xs place-items-center rounded-2xl border border-border-subtle bg-white p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrUrl}
                    alt={`รูป QR รับเงินของ ${paying ? other.name : accountName}`}
                    className="h-auto max-h-60 w-auto max-w-full object-contain"
                  />
                </div>
              )}

              <p className="text-center text-label-sm text-text-muted">
                {activeQrMode === "dynamic"
                  ? `สแกนด้วยแอปธนาคาร ยอด ${thb(qrAmount, { decimals: true })} จะขึ้นอัตโนมัติ`
                  : `ยอดที่ต้องโอน ${thb(qrAmount, { decimals: qrAmount % 1 !== 0 })} · สแกนด้วยแอปธนาคารเพื่อโอนให้ ${paying ? other.name : "คุณ"}`}
              </p>

              <Button
                variant="secondary"
                fullWidth
                onClick={downloadQr}
                icon={<Icon name="download" size={18} className="text-primary" />}
              >
                {activeQrMode === "dynamic"
                  ? "บันทึกรูป PromptPay QR (PNG)"
                  : "บันทึกรูป QR"}
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border-subtle overflow-hidden rounded-xl border border-border-subtle">
              <div className="flex items-center justify-between bg-surface-container-low/60 px-4 py-3">
                <span className="text-label-md font-medium text-on-surface-variant">
                  ยอดที่ต้องโอน
                </span>
                <span className="money tabular-nums text-title-md font-bold text-primary">
                  {thb(qrAmount, { decimals: qrAmount % 1 !== 0 })}
                </span>
              </div>

              {accountNumber ? (
                <>
                  <InfoRow
                    icon="account_balance"
                    label="ธนาคาร"
                    value={bankName}
                  />
                  <InfoRow
                    icon="badge"
                    label="ชื่อบัญชี"
                    value={accountName}
                  />
                  <InfoRow
                    icon="account_balance_wallet"
                    label="เลขที่บัญชี"
                    value={accountNumber}
                    copied={copiedKey === "account"}
                    onCopy={() => copyValue("account", accountNumber)}
                  />
                </>
              ) : null}

              {promptPayId ? (
                <InfoRow
                  icon="smartphone"
                  label="พร้อมเพย์"
                  value={formattedPromptPay || promptPayId}
                  copied={copiedKey === "promptpay"}
                  onCopy={() => copyValue("promptpay", copyablePromptPay)}
                />
              ) : null}

              {!accountNumber && !promptPayId ? (
                <p className="px-4 py-4 text-center text-label-md text-text-muted">
                  {recipientLabel}ไม่ได้ระบุเลขบัญชีหรือพร้อมเพย์
                </p>
              ) : null}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-1.5 rounded-xl border border-amber-300/50 bg-amber-50 px-4 py-5 text-center dark:border-amber-400/25 dark:bg-amber-400/10">
          <Icon
            name="error"
            size={24}
            className="text-amber-600 dark:text-amber-400"
          />
          <p className="text-label-lg font-semibold text-amber-900 dark:text-amber-200">
            {paying
              ? "เจ้าหนี้ยังไม่ได้ตั้งค่าช่องทางรับเงิน"
              : "คุณยังไม่ได้ตั้งค่าช่องทางรับเงิน"}
          </p>
          <p className="text-label-sm leading-relaxed text-amber-800/80 dark:text-amber-200/75">
            {paying
              ? `ติดต่อ ${other.name} โดยตรงเพื่อขอเลขบัญชีหรือพร้อมเพย์ แล้วค่อยกลับมายืนยัน`
              : "เพิ่มเบอร์พร้อมเพย์ เลขบัญชี หรือรูป QR ได้ที่หน้าโปรไฟล์"}
          </p>
        </div>
      )}

      <div className="space-y-2 border-t border-border-subtle pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label
            htmlFor="settle-amount"
            className="text-label-lg font-medium text-text-primary"
          >
            จำนวนที่จะ{paying ? "จ่าย" : "รับ"}
          </label>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setAmount(String(due))}
              className="press ring-focus inline-flex min-h-10 items-center rounded-lg bg-primary-fixed px-3 text-label-sm font-semibold text-primary transition-colors hover:bg-primary-fixed-dim md:min-h-8"
            >
              เต็มจำนวน
            </button>
            <button
              type="button"
              onClick={() =>
                setAmount(String(Math.round((due / 2) * 100) / 100))
              }
              className="press ring-focus inline-flex min-h-10 items-center rounded-lg bg-surface-container-low px-3 text-label-sm font-semibold text-on-surface-variant transition-colors hover:text-text-primary md:min-h-8"
            >
              ครึ่งหนึ่ง
            </button>
          </div>
        </div>
        <MoneyInput id="settle-amount" value={amount} onChange={setAmount} />
      </div>

      {/* Hybrid Slip Upload & Verification */}
      <div>
        <input
          ref={inputRef}
          id="slip-upload"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => void onSlipChange(event.target.files?.[0])}
        />

        {liveSlipState === "none" ? (
          <label
            htmlFor="slip-upload"
            className="flex min-h-20 cursor-pointer items-center gap-3.5 rounded-xl border border-dashed border-border-subtle bg-surface-container-low/40 px-4 py-3.5 transition-colors hover:border-primary/40 hover:bg-primary-fixed/25"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface-container-lowest text-primary shadow-soft">
              <ScanLine className="h-5 w-5" strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-label-lg font-semibold text-text-primary">
                แนบสลิปโอนเงิน (ตรวจอัตโนมัติ)
              </p>
              <p className="truncate text-label-sm text-text-muted">
                ตรวจสลิปซ้ำ ยอดโอน และบัญชีผู้รับอัตโนมัติ · JPG, PNG, WEBP
              </p>
            </div>
          </label>
        ) : liveSlipState === "verifying" ? (
          <div className="flex items-center gap-3.5 rounded-xl border border-primary/25 bg-primary-fixed/40 px-4 py-3.5">
            {slipPreviewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={slipPreviewUrl}
                alt="กำลังตรวจสลิป"
                className="h-12 w-10 shrink-0 rounded-lg border border-border-subtle/70 object-cover"
              />
            ) : null}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-label-lg font-semibold text-primary">
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={2} />
                <span>กำลังตรวจสอบสลิป...</span>
              </div>
              <p className="mt-0.5 text-label-sm text-text-muted">
                กำลังสแกน QR กันสลิปซ้ำและตรวจสอบยอดเงิน
              </p>
            </div>
          </div>
        ) : verification ? (
          <div
            className={cn(
              "space-y-3 rounded-xl border p-3.5 transition-colors",
              liveSlipState === "verified" &&
                "border-emerald-500/30 bg-emerald-50/60 dark:border-emerald-500/25 dark:bg-emerald-500/[0.08]",
              liveSlipState === "warning" &&
                "border-amber-500/35 bg-amber-50/70 dark:border-amber-400/25 dark:bg-amber-500/[0.08]",
              liveSlipState === "blocked" &&
                "border-rose-500/35 bg-rose-50/70 dark:border-rose-500/25 dark:bg-rose-500/[0.08]",
            )}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                {liveSlipState === "verified" ? (
                  <ShieldCheck
                    className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
                    strokeWidth={2}
                  />
                ) : liveSlipState === "warning" ? (
                  <AlertTriangle
                    className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400"
                    strokeWidth={2}
                  />
                ) : (
                  <ShieldAlert
                    className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400"
                    strokeWidth={2}
                  />
                )}
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p
                      className={cn(
                        "text-label-lg font-semibold",
                        liveSlipState === "verified" &&
                          "text-emerald-800 dark:text-emerald-300",
                        liveSlipState === "warning" &&
                          "text-amber-900 dark:text-amber-200",
                        liveSlipState === "blocked" &&
                          "text-rose-800 dark:text-rose-300",
                      )}
                    >
                      {liveSlipState === "verified"
                        ? "ตรวจสอบสลิปผ่านแล้ว"
                        : liveSlipState === "warning"
                          ? "กรุณาตรวจสอบผู้รับบนสลิป"
                          : verification.status === "duplicate"
                            ? "สลิปนี้ถูกใช้งานไปแล้ว"
                            : !liveAmountMatched && slipAmount !== null
                              ? "ยอดบนสลิปไม่ตรงกับยอดที่ระบุ"
                              : "สลิปไม่ผ่านการตรวจสอบ"}
                    </p>
                    {verification.verificationMethod && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-surface-container-lowest/90 px-2 py-0.5 text-[10px] font-semibold text-on-surface-variant ring-1 ring-border-subtle/80">
                        {verification.verificationMethod === "checkslips" ? (
                          <>
                            <ShieldCheck className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                            CheckSlips
                          </>
                        ) : (
                          <>
                            <Sparkles className="h-3 w-3 text-primary" />
                            AI ตรวจสลิป
                          </>
                        )}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={clearSlip}
                aria-label="ลบสลิป"
                className="press ring-focus flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-text-muted transition-colors hover:bg-surface-container-lowest/80 hover:text-text-primary"
              >
                <X className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>

            <div className="flex items-start gap-3">
              {slipPreviewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={slipPreviewUrl}
                  alt="สลิปที่แนบ"
                  className="h-14 w-12 shrink-0 rounded-lg border border-border-subtle/70 object-cover"
                />
              ) : null}

              <div className="min-w-0 flex-1 space-y-0.5 text-label-sm">
                {slipAmount !== null ? (
                  <p className="text-on-surface-variant">
                    ยอดโอน:{" "}
                    <span className="money tabular-nums font-semibold text-text-primary">
                      {thb(slipAmount, { decimals: slipAmount % 1 !== 0 })}
                    </span>
                  </p>
                ) : null}

                {(verification.extracted.receiverName ||
                  verification.extracted.receiverAccount) && (
                  <p className="truncate text-on-surface-variant">
                    ผู้รับ:{" "}
                    <span className="font-medium text-text-primary">
                      {[
                        verification.extracted.receiverName,
                        verification.extracted.receiverAccount,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </p>
                )}

                {verification.extracted.transactionDate ? (
                  <p className="truncate text-text-muted">
                    เวลา: {verification.extracted.transactionDate}
                  </p>
                ) : null}

                {liveSlipState !== "verified" && (
                  <p
                    className={cn(
                      "pt-0.5 leading-snug",
                      liveSlipState === "warning"
                        ? "text-amber-800 dark:text-amber-200/90"
                        : "text-rose-700 dark:text-rose-300",
                    )}
                  >
                    {!liveAmountMatched &&
                    slipAmount !== null &&
                    verification.status !== "duplicate" &&
                    verification.status !== "rejected"
                      ? `ยอดบนสลิป (${thb(slipAmount, { decimals: slipAmount % 1 !== 0 })}) ไม่ตรงกับยอดที่จะ${paying ? "จ่าย" : "รับ"} (${thb(qrAmount, { decimals: qrAmount % 1 !== 0 })})`
                      : verification.message}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canAutoAdjustAmount && slipAmount !== null && (
                <button
                  type="button"
                  onClick={() => setAmount(String(slipAmount))}
                  className="press ring-focus inline-flex h-9 items-center rounded-lg bg-[#2563eb] px-3 text-label-sm font-semibold text-white transition-colors hover:bg-[#1d4ed8]"
                >
                  ใช้ยอด {thb(slipAmount, { decimals: slipAmount % 1 !== 0 })} ตามสลิป
                </button>
              )}

              <label
                htmlFor="slip-upload"
                className="press ring-focus inline-flex h-9 cursor-pointer items-center rounded-lg border border-border-subtle bg-surface-container-lowest px-3 text-label-sm font-medium text-on-surface-variant transition-colors hover:text-text-primary"
              >
                เปลี่ยนรูปสลิป
              </label>
            </div>
          </div>
        ) : null}
      </div>

      <Button
        size="lg"
        fullWidth
        onClick={confirm}
        loading={saving}
        disabled={!canSubmit}
        icon={
          <Icon
            name={paying ? "check_circle" : "done_all"}
            size={20}
            filled
          />
        }
      >
        {paying ? "ยืนยันการจ่ายหนี้" : "ยืนยันว่าได้รับเงินแล้ว"}
      </Button>
    </div>
  );
}

function TabButton({
  active,
  icon,
  children,
  onClick,
}: {
  active: boolean;
  icon: string;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "press ring-focus flex min-h-11 items-center justify-center gap-1.5 rounded-[10px] px-2 text-label-md font-semibold transition-all md:min-h-9",
        active
          ? "bg-surface-container-lowest text-text-primary shadow-soft"
          : "text-text-muted hover:text-text-primary",
      )}
    >
      <Icon
        name={icon}
        size={16}
        className={active ? "text-primary" : undefined}
      />
      {children}
    </button>
  );
}

function InfoRow({
  icon,
  label,
  value,
  copied,
  onCopy,
}: {
  icon: string;
  label: string;
  value: string;
  copied?: boolean;
  onCopy?: () => void;
}) {
  return (
    <div className="flex items-center gap-3 bg-surface-container-lowest px-4 py-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-surface-container-low text-on-surface-variant">
        <Icon name={icon} size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-label-sm text-text-muted">{label}</p>
        <p className="money tabular-nums truncate text-label-lg font-semibold text-text-primary">
          {value}
        </p>
      </div>
      {onCopy ? (
        <button
          type="button"
          onClick={onCopy}
          className={cn(
            "press ring-focus flex min-h-10 shrink-0 items-center gap-1 rounded-lg border px-3 text-label-sm font-semibold transition-colors md:min-h-8",
            copied
              ? "border-owed-to-you/35 bg-owed-to-you/10 text-owed-to-you"
              : "border-border-subtle text-primary hover:bg-primary-fixed/50",
          )}
        >
          <Icon name={copied ? "check" : "content_copy"} size={15} />
          {copied ? "คัดลอกแล้ว" : "คัดลอก"}
        </button>
      ) : null}
    </div>
  );
}
