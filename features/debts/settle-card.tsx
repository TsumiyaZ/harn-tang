"use client";

import { useRef, useState, type ReactNode } from "react";
import type { Member, PaymentProfile } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { MoneyInput } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { cn, thb } from "@/lib/utils";
import type { SettlementSlip } from "@/lib/app-data";

type ChannelTab = "qr" | "account";

export function SettleCard({
  other,
  balance,
  groupName,
  paymentProfile,
  onSettle,
}: {
  other: Member;
  balance: number;
  groupName?: string;
  paymentProfile: PaymentProfile;
  onSettle: (amount: number, slip: SettlementSlip | null) => Promise<void>;
}) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const paying = balance < 0;
  const due = Math.abs(balance);
  const [amount, setAmount] = useState(String(due));
  const [slip, setSlip] = useState<SettlementSlip | null>(null);
  const [tab, setTab] = useState<ChannelTab>("qr");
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

  const hasQr = Boolean(qrUrl);
  const hasAccount = Boolean(promptPayId || accountNumber);
  const hasChannel = hasQr || hasAccount;
  const showTabs = hasQr && hasAccount;
  const activeTab: ChannelTab = hasQr && hasAccount ? tab : hasQr ? "qr" : "account";
  const recipientLabel = paying ? other.name : "คุณ";

  async function copyValue(key: string, value: string) {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      toast("คัดลอกแล้ว");
      setTimeout(() => setCopiedKey((current) => (current === key ? null : current)), 1800);
    } catch {
      toast("คัดลอกไม่สำเร็จ ลองคัดลอกด้วยมืออีกครั้ง", "error");
    }
  }

  async function downloadQr() {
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
      link.download = `promptpay-qr-${accountName}.${extension}`;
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
    <div className="space-y-5 rounded-2xl border border-border-subtle bg-surface-container-lowest p-5 shadow-[0_6px_24px_rgba(15,23,42,0.06)] md:p-6">
      <div className="flex flex-col items-center gap-1 border-b border-border-subtle pb-4 text-center">
        <span className="mb-1 rounded-full bg-primary-fixed px-3 py-1 text-label-md font-semibold text-primary">
          {groupName ? `${groupName} · ชำระหนี้` : "ชำระหนี้"}
        </span>
        <h2 className="text-headline-sm text-text-primary">
          {paying ? `โอนจ่ายให้ ${other.name}` : `รับเงินจาก ${other.name}`}
        </h2>
        <p className="money text-display-lg font-bold text-primary">
          {thb(due, { decimals: due % 1 !== 0 })}
        </p>
        <p className="text-label-md text-on-surface-variant">
          {paying
            ? `คุณติด ${other.name} อยู่ · เลือกจ่ายเต็มหรือบางส่วนได้`
            : `${other.name} ติดคุณอยู่ · ยืนยันเมื่อได้รับเงินแล้ว`}
        </p>
      </div>

      {hasChannel ? (
        <div className="space-y-3 rounded-2xl border border-border-subtle bg-surface-card p-4">
          <div className="flex items-center gap-2 text-label-lg font-semibold text-primary">
            <Icon name="account_balance_wallet" size={20} />
            <span>ช่องทางรับเงินของ{recipientLabel}</span>
          </div>

          {showTabs ? (
            <div
              role="tablist"
              aria-label="ช่องทางการโอน"
              className="grid grid-cols-2 gap-1 rounded-xl bg-surface-container-lowest p-1"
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
              <div className="grid place-items-center rounded-2xl border border-border-subtle bg-white p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={qrUrl}
                  alt={`รูป QR รับเงินของ ${paying ? other.name : accountName}`}
                  className="h-auto max-h-64 w-auto max-w-full object-contain"
                />
              </div>
              <p className="text-center text-label-md text-on-surface-variant">
                ยอดที่ต้องโอน {thb(due, { decimals: due % 1 !== 0 })} · สแกนด้วยแอปธนาคารเพื่อจ่ายให้{" "}
                {paying ? other.name : "คุณ"}
              </p>
              <button
                type="button"
                onClick={downloadQr}
                className="press flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface-container-lowest px-4 py-2.5 text-label-lg font-semibold text-text-primary transition-all hover:border-primary/40 hover:bg-surface-container-low"
              >
                <Icon name="download" size={18} className="text-primary" />
                บันทึกรูป QR
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-xl bg-primary-fixed px-3 py-2">
                <span className="text-label-md font-semibold text-primary">
                  ยอดที่ต้องโอน
                </span>
                <span className="money text-title-md font-bold text-primary">
                  {thb(due, { decimals: due % 1 !== 0 })}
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
                  value={promptPayId}
                  copied={copiedKey === "promptpay"}
                  onCopy={() => copyValue("promptpay", promptPayId)}
                />
              ) : null}

              {!accountNumber && !promptPayId ? (
                <p className="rounded-xl border border-dashed border-border-subtle bg-surface-container-lowest px-4 py-4 text-center text-label-md text-on-surface-variant">
                  {recipientLabel}ไม่ได้ระบุเลขบัญชีหรือพร้อมเพย์
                </p>
              ) : null}
            </div>
          )}
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-amber-300/50 bg-amber-50 px-4 py-6 text-center dark:border-amber-400/30 dark:bg-amber-400/10">
          <Icon name="error" size={28} className="text-amber-600 dark:text-amber-400" />
          <p className="text-label-lg font-semibold text-amber-900 dark:text-amber-200">
            {paying
              ? "เจ้าหนี้ยังไม่ได้ตั้งค่าช่องทางรับเงิน"
              : "คุณยังไม่ได้ตั้งค่าช่องทางรับเงิน"}
          </p>
          <p className="text-label-md leading-relaxed text-amber-800/80 dark:text-amber-200/70">
            {paying
              ? `ติดต่อ ${other.name} โดยตรงเพื่อขอเลขบัญชีหรือพร้อมเพย์ แล้วค่อยกลับมายืนยันการจ่าย`
              : "เพิ่มรูป QR หรือเลขบัญชีได้ที่หน้าโปรไฟล์ เพื่อให้เพื่อนโอนคืนได้ง่ายขึ้น"}
          </p>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-label-lg font-semibold text-text-primary">
            จำนวนที่จะ{paying ? "จ่าย" : "รับ"}
          </p>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => setAmount(String(due))}
              className="rounded-lg bg-primary-fixed px-2 py-1 text-label-sm font-semibold text-primary hover:bg-primary-fixed-dim"
            >
              เต็มจำนวน
            </button>
            <button
              type="button"
              onClick={() => setAmount(String(Math.round((due / 2) * 100) / 100))}
              className="rounded-lg bg-surface-container-low px-2 py-1 text-label-sm font-semibold text-on-surface-variant hover:bg-surface-container"
            >
              ครึ่งหนึ่ง
            </button>
          </div>
        </div>
        <MoneyInput value={amount} onChange={setAmount} />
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
            "flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed p-4 text-center transition-all",
            slip
              ? "border-owed-to-you/40 bg-owed-to-you/5"
              : "border-border-subtle bg-surface-card hover:border-primary/50 hover:bg-surface-container-low",
          )}
        >
          <Icon
            name={slip ? "task_alt" : "cloud_upload"}
            size={24}
            className={slip ? "text-owed-to-you" : "text-primary"}
          />
          <span className="text-label-lg font-semibold text-text-primary">
            {slip ? "แนบสลิปเรียบร้อยแล้ว" : "แนบสลิปโอนเงิน"}
          </span>
          <span className="max-w-full truncate text-label-md text-on-surface-variant">
            {slip?.name ?? "รองรับไฟล์ JPG, PNG, WEBP (ไม่บังคับ)"}
          </span>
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
        "flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-2 text-label-md font-semibold transition-colors",
        active
          ? "bg-surface-card text-primary shadow-sm"
          : "text-on-surface-variant hover:text-text-primary",
      )}
    >
      <Icon name={icon} size={16} />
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
    <div className="flex items-center gap-2.5 rounded-xl border border-border-subtle bg-surface-container-lowest px-3 py-2.5">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary-fixed text-primary">
        <Icon name={icon} size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-label-sm text-on-surface-variant">{label}</p>
        <p className="money truncate text-label-lg font-semibold text-text-primary">
          {value}
        </p>
      </div>
      {onCopy ? (
        <button
          type="button"
          onClick={onCopy}
          className={cn(
            "press flex min-h-9 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-label-sm font-semibold transition-colors",
            copied
              ? "border-owed-to-you/40 bg-owed-to-you/10 text-owed-to-you"
              : "border-border-subtle text-primary hover:bg-primary-fixed/40",
          )}
        >
          <Icon name={copied ? "check" : "content_copy"} size={15} />
          {copied ? "คัดลอกแล้ว" : "คัดลอก"}
        </button>
      ) : null}
    </div>
  );
}
