"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import type { Member, PaymentProfile } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { MoneyInput } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import {
  PromptPayQr,
  downloadPromptPayQrPng,
} from "@/components/ui/promptpay-qr";
import { useToast } from "@/components/ui/toast";
import { buildPromptPayPayload, formatPromptPayId } from "@/lib/promptpay";
import { cn, thb } from "@/lib/utils";
import type { SettlementSlip } from "@/lib/app-data";

type ChannelTab = "qr" | "account";
type QrMode = "dynamic" | "uploaded";

export function SettleCard({
  other,
  balance,
  groupName,
  paymentProfile,
  onSettle,
  embedded = false,
}: {
  other: Member;
  balance: number;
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
  const [tab, setTab] = useState<ChannelTab>("qr");
  const [qrMode, setQrMode] = useState<QrMode>("dynamic");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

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

  function onSlipChange(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast("แนบไฟล์รูปภาพเท่านั้น", "error");
      return;
    }
    if (file.size > 1_400_000) {
      toast("ไฟล์ใหญ่เกินไป กรุณาใช้รูปที่เล็กลง (ไม่เกิน 1.4 MB)", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setSlip({ name: file.name, dataUrl: String(reader.result) });
      toast("แนบสลิปเรียบร้อยแล้ว");
    };
    reader.onerror = () => toast("อ่านไฟล์สลิปไม่สำเร็จ", "error");
    reader.readAsDataURL(file);
  }

  async function confirm() {
    if (saving) return;
    const value = Number(amount);
    if (!(value > 0)) {
      toast("ใส่จำนวนเงินก่อนยืนยัน", "error");
      return;
    }
    if (value > due + 0.004) {
      toast(`ยอดนี้มากกว่าหนี้ที่ค้างอยู่ (${thb(due)})`, "error");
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
          <p className="money text-display-lg-mobile font-bold text-text-primary sm:text-display-lg">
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
          <p className="money text-display-lg font-bold text-text-primary">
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
                        <p className="money text-headline-sm font-bold text-[#1d4ed8]">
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
                      <p className="money text-label-sm text-slate-500">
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
                <span className="money text-title-md font-bold text-primary">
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

      <div>
        <input
          ref={inputRef}
          id="slip-upload"
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(event) => onSlipChange(event.target.files?.[0])}
        />
        <label
          htmlFor="slip-upload"
          className={cn(
            "flex min-h-20 cursor-pointer items-center gap-3.5 rounded-xl border border-dashed px-4 py-3.5 transition-colors",
            slip
              ? "border-owed-to-you/40 bg-owed-to-you/8"
              : "border-border-subtle bg-surface-container-low/40 hover:border-primary/40 hover:bg-primary-fixed/25",
          )}
        >
          <span
            className={cn(
              "grid h-10 w-10 shrink-0 place-items-center rounded-xl",
              slip
                ? "bg-owed-to-you/15 text-owed-to-you"
                : "bg-surface-container-lowest text-primary",
            )}
          >
            <Icon name={slip ? "task_alt" : "cloud_upload"} size={20} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-label-lg font-semibold text-text-primary">
              {slip ? "แนบสลิปเรียบร้อยแล้ว" : "แนบสลิปโอนเงิน (ไม่บังคับ)"}
            </p>
            <p className="truncate text-label-sm text-text-muted">
              {slip?.name ?? "รองรับไฟล์ JPG, PNG, WEBP"}
            </p>
          </div>
        </label>
      </div>

      <Button
        size="lg"
        fullWidth
        onClick={confirm}
        loading={saving}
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
        <p className="money truncate text-label-lg font-semibold text-text-primary">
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
