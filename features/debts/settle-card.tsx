"use client";

import { useRef, useState } from "react";
import type { Member, PaymentProfile } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { MoneyInput } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { PromptPayQr } from "@/components/ui/promptpay-qr";
import { useToast } from "@/components/ui/toast";
import { cn, thb } from "@/lib/utils";

function mockPromptPay(member: Member) {
  let hash = 7;
  for (let index = 0; index < member.id.length; index += 1) {
    hash = (hash * 31 + member.id.charCodeAt(index)) % 100000000;
  }
  const digits = String(hash).padStart(8, "0");
  return `08${digits.slice(0, 1)}-${digits.slice(1, 4)}-${digits.slice(4, 8)}`;
}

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
  onSettle: (amount: number) => void;
}) {
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const paying = balance < 0;
  const due = Math.abs(balance);
  const [amount, setAmount] = useState(String(due));
  const [slip, setSlip] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const account = paying ? mockPromptPay(other) : paymentProfile.promptPay;
  const qrPayload = `${paying ? "PAY" : "RECV"}:${other.id}:${amount || due}:${account}`;

  async function copyAccount() {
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
    setSlip(file.name);
    toast("แนบสลิปเรียบร้อยแล้ว");
  }

  function confirm() {
    const value = Number(amount);
    if (!(value > 0)) {
      toast("ใส่จำนวนเงินก่อนยืนยัน", "error");
      return;
    }
    if (value > due + 0.004) {
      toast(`ยอดนี้มากกว่าหนี้ที่ค้างอยู่ (${thb(due)})`, "error");
      return;
    }
    onSettle(value);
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
        <PromptPayQr payload={qrPayload} className="h-44 w-44" />
        <p className="text-center text-label-md text-on-surface-variant">
          ยอดเงินถูกระบุอัตโนมัติใน QR Code แล้ว ·{" "}
          {paying ? `${other.name} (mock)` : paymentProfile.accountName}
        </p>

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
          {copied ? `คัดลอกแล้ว (${account})` : `คัดลอกเลขบัญชี (${account})`}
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
            {slip ?? "รองรับไฟล์ JPG, PNG (ไม่บังคับ)"}
          </span>
        </label>
      </div>

      <Button
        size="lg"
        fullWidth
        onClick={confirm}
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
