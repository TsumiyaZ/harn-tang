"use client";

import { useRef, useState } from "react";
import type { Member, PaymentProfile } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { MoneyInput } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { PromptPayQr } from "@/components/ui/promptpay-qr";
import { useToast } from "@/components/ui/toast";
import { buildPromptPayPayload } from "@/lib/promptpay";
import { cn, thb } from "@/lib/utils";
import type { SettlementSlip } from "@/lib/app-data";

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
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const recipient = paying ? other.payment : paymentProfile;
  const promptPayId = recipient?.promptPay?.trim() ?? "";
  const account =
    recipient?.promptPay?.trim() ||
    recipient?.accountNumber?.trim() ||
    "";
  const accountName = paying
    ? recipient?.accountName?.trim() || other.name
    : recipient?.accountName?.trim() || "คุณ";
  const bankName = recipient?.bank?.trim() || "พร้อมเพย์";

  const qrPayload = promptPayId
    ? buildPromptPayPayload({
        promptPay: promptPayId,
        amount: Number(amount) > 0 ? Number(amount) : due,
      })
    : null;

  async function copyAccount() {
    if (!account) {
      toast("เพื่อนยังไม่ได้ตั้งค่าช่องทางรับเงิน", "error");
      return;
    }
    try {
      await navigator.clipboard.writeText(account);
      setCopied(true);
      toast("คัดลอกเลขบัญชีแล้ว");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast("คัดลอกไม่สำเร็จ ลองคัดลอกด้วยมืออีกครั้ง", "error");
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
          {groupName ? `${groupName} · PromptPay` : "PromptPay Settle Up"}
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

      <div className="flex flex-col items-center gap-3 rounded-2xl border border-border-subtle bg-surface-card p-4">
        <div className="flex items-center gap-2 text-label-lg font-semibold text-primary">
          <Icon name="qr_code_2" size={20} />
          <span>
            {paying
              ? `สแกน QR พร้อมเพย์ของ ${other.name}`
              : "ให้เพื่อนสแกน QR พร้อมเพย์ของคุณ"}
          </span>
        </div>
        {qrPayload ? (
          <>
            <PromptPayQr
              payload={qrPayload}
              label={`พร้อมเพย์ ${accountName}`}
              className="h-44 w-44"
            />
            <p className="text-center text-label-md text-on-surface-variant">
              ยอดเงินถูกระบุอัตโนมัติใน QR Code แล้ว · {bankName} · {accountName}
            </p>
          </>
        ) : (
          <div className="flex w-full flex-col items-center gap-2 rounded-xl border border-dashed border-border-subtle bg-surface-container-lowest px-4 py-6 text-center">
            <Icon name="qr_code_2" size={30} className="text-outline" />
            <p className="text-label-md leading-relaxed text-on-surface-variant">
              {paying
                ? `${other.name} ยังไม่ได้ตั้งค่าพร้อมเพย์`
                : "คุณยังไม่ได้ตั้งค่าพร้อมเพย์"}
              <br />
              ใช้เลขบัญชีด้านล่างโอนได้เลย
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={copyAccount}
          className={cn(
            "press flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border bg-surface-container-lowest px-4 py-2.5 text-label-lg font-semibold transition-all",
            copied
              ? "border-owed-to-you text-owed-to-you"
              : "border-border-subtle text-text-primary hover:border-primary/40 hover:bg-surface-container-low",
          )}
        >
          <Icon
            name={copied ? "check" : "content_copy"}
            size={18}
            className={copied ? "text-owed-to-you" : "text-primary"}
          />
          {copied
            ? `คัดลอกแล้ว (${account})`
            : account
              ? `คัดลอกเลขบัญชี (${account})`
              : "ยังไม่มีช่องทางรับเงิน"}
        </button>
      </div>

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
