"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import { useApp } from "@/components/providers/app-provider";
import { AppHeader } from "@/components/layout/app-header";
import { AppShell } from "@/components/layout/app-shell";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field, TextInput, inputBase } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { PromptPayQr } from "@/components/ui/promptpay-qr";
import { useToast } from "@/components/ui/toast";
import { bankOptions } from "@/lib/bank-options";
import {
  buildPromptPayPayload,
  describePromptPayId,
  formatPromptPayId,
} from "@/lib/promptpay";
import { cn } from "@/lib/utils";

const PAYMENT_QR_MAX_BYTES = 5 * 1024 * 1024;
const PAYMENT_QR_TYPES = ["image/png", "image/jpeg", "image/webp"];

export function ProfilePage() {
  const toast = useToast();
  const {
    profile,
    paymentProfile,
    groups,
    bills,
    ledger,
    currentUserId,
    updatePaymentProfile,
    updateProfile,
  } = useApp();

  const [promptPay, setPromptPay] = useState(paymentProfile.promptPay);
  const [bankId, setBankId] = useState(paymentProfile.bankId);
  const [accountNumber, setAccountNumber] = useState(
    paymentProfile.accountNumber,
  );
  const [accountName, setAccountName] = useState(paymentProfile.accountName);
  const [qrImage, setQrImage] = useState(paymentProfile.qrImage ?? "");
  const [qrPreview, setQrPreview] = useState("");
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const qrInputRef = useRef<HTMLInputElement>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState(profile.name);
  const [savingPayment, setSavingPayment] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const bankLabel =
    bankOptions.find((bank) => bank.id === bankId)?.label ??
    bankOptions[0].label;

  const hasPaymentInfo = Boolean(
    paymentProfile.promptPay.trim() ||
      paymentProfile.accountNumber.trim() ||
      paymentProfile.qrImage,
  );
  const promptPayKind = describePromptPayId(promptPay);
  const promptPayPreviewPayload = buildPromptPayPayload({ promptPay });
  const promptPayKindLabel =
    promptPayKind === "mobile"
      ? "เบอร์มือถือพร้อมเพย์"
      : promptPayKind === "national-id"
        ? "เลขบัตรประชาชน / ผู้เสียภาษี"
        : promptPayKind === "ewallet"
          ? "e-Wallet ID"
          : null;
  const displayQr = qrPreview || qrImage;

  const totalBills = bills.length;
  const activeGroups = groups.filter((group) =>
    group.memberIds.includes(currentUserId),
  ).length;
  const settledCount = ledger.filter(
    (entry) => entry.kind === "settlement",
  ).length;

  async function savePayment(event: FormEvent) {
    event.preventDefault();
    if (savingPayment) return;
    if (
      !qrFile &&
      !qrImage &&
      !promptPay.trim() &&
      !accountNumber.trim()
    ) {
      toast("กรอกพร้อมเพย์ เลขบัญชี หรือเพิ่มรูป QR อย่างน้อยหนึ่งอย่าง", "error");
      return;
    }
    setSavingPayment(true);
    try {
      let qrUrl = qrImage;
      if (qrFile) {
        const form = new FormData();
        form.append("file", qrFile);
        const response = await fetch("/api/profile/qr", {
          method: "POST",
          body: form,
        });
        const data = (await response.json().catch(() => ({}))) as {
          url?: string;
        };
        if (!response.ok || !data.url) {
          toast("อัปโหลดรูป QR ไม่สำเร็จ กรุณาลองใหม่", "error");
          return;
        }
        qrUrl = data.url;
      }

      await updatePaymentProfile({
        method: "bank",
        promptPay: promptPay.trim(),
        bank: bankLabel,
        bankId,
        accountNumber: accountNumber.trim(),
        accountName: accountName.trim() || profile.name,
        qrImage: qrUrl,
      });
      setQrImage(qrUrl);
      setQrFile(null);
      setQrPreview("");
      setPaymentOpen(false);
      toast("บันทึกข้อมูลการรับเงินเรียบร้อยแล้ว");
    } catch {
      toast("บันทึกข้อมูลการรับเงินไม่สำเร็จ กรุณาลองใหม่", "error");
    } finally {
      setSavingPayment(false);
    }
  }

  function openPaymentSettings() {
    setPromptPay(paymentProfile.promptPay);
    setBankId(paymentProfile.bankId);
    setAccountNumber(paymentProfile.accountNumber);
    setAccountName(paymentProfile.accountName);
    setQrImage(paymentProfile.qrImage ?? "");
    setQrPreview("");
    setQrFile(null);
    setPaymentOpen(true);
  }

  async function handleQrFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!PAYMENT_QR_TYPES.includes(file.type)) {
      toast("รองรับเฉพาะไฟล์ PNG, JPG หรือ WEBP", "error");
      return;
    }
    if (file.size > PAYMENT_QR_MAX_BYTES) {
      toast("รูปใหญ่เกินไป (ไม่เกิน 5 MB)", "error");
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setQrPreview(dataUrl);
      setQrFile(file);
    } catch {
      toast("อ่านรูป QR ไม่สำเร็จ กรุณาลองใหม่", "error");
    }
  }

  function removeQr() {
    setQrFile(null);
    setQrPreview("");
    setQrImage("");
  }

  async function saveProfile() {
    if (savingProfile) return;
    if (!editName.trim()) {
      toast("กรอกชื่อที่ใช้แสดงก่อนนะ", "error");
      return;
    }
    setSavingProfile(true);
    try {
      await updateProfile({ name: editName.trim() });
      setEditOpen(false);
      toast("อัปเดตโปรไฟล์แล้ว");
    } catch {
      toast("อัปเดตโปรไฟล์ไม่สำเร็จ กรุณาลองใหม่", "error");
    } finally {
      setSavingProfile(false);
    }
  }

  return (
    <AppShell>
      <AppHeader variant="brand" active="profile" />

      <main className="mx-auto w-full max-w-xl space-y-5 px-4 pb-10 pt-4 md:px-6 md:pt-6">
        {/* Centered Overlapping Avatar Hero */}
        <section className="relative mt-11 rounded-3xl border border-teal-200/70 bg-gradient-to-b from-teal-50/85 via-emerald-50/40 to-surface-container-lowest px-5 pb-5 pt-14 shadow-soft dark:border-border-subtle dark:from-teal-500/[0.10] dark:via-surface-container-lowest dark:to-surface-container-lowest">
          {/* Top-left Payment Settings circular button */}
          <button
            type="button"
            aria-label="ตั้งค่าช่องทางรับเงิน"
            title="ตั้งค่าช่องทางรับเงิน"
            onClick={openPaymentSettings}
            className="press ring-focus absolute left-4 top-4 grid h-10 w-10 place-items-center rounded-full border border-border-subtle/80 bg-surface-container-lowest text-on-surface-variant shadow-soft transition-colors hover:border-primary/40 hover:text-primary"
          >
            <Icon name="settings" size={19} />
          </button>

          {/* Top-right Edit Name circular button */}
          <button
            type="button"
            aria-label="แก้ไขชื่อแสดงผล"
            title="แก้ไขชื่อแสดงผล"
            onClick={() => {
              setEditName(profile.name);
              setEditOpen(true);
            }}
            className="press ring-focus absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full border border-border-subtle/80 bg-surface-container-lowest text-on-surface-variant shadow-soft transition-colors hover:border-primary/40 hover:text-primary"
          >
            <Icon name="edit" size={18} />
          </button>

          {/* Floating Centered Avatar */}
          <div className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2">
            <Avatar
              name={profile.name}
              tone={profile.tone}
              src={profile.avatarUrl}
              size="3xl"
              className="ring-4 ring-surface shadow-float"
            />
          </div>

          {/* Centered Identity */}
          <div className="text-center">
            <div className="inline-flex max-w-full items-center justify-center gap-1.5">
              <h1 className="truncate text-headline-md font-bold text-text-primary">
                {profile.name}
              </h1>
              <span
                title="เชื่อมต่อ Google แล้ว"
                className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-owed-to-you/15 px-2 py-0.5 text-[11px] font-semibold text-owed-to-you"
              >
                <Icon name="verified" size={12} />
                Google
              </span>
            </div>
            <p className="mt-0.5 truncate text-body-md text-text-muted">
              {profile.email}
            </p>
          </div>

          {/* Compact 3-Stat Pill Card */}
          <div className="mt-5 grid grid-cols-3 divide-x divide-border-subtle/80 rounded-2xl border border-border-subtle/80 bg-surface-container-lowest py-3 text-center shadow-soft">
            <div className="px-2">
              <p className="money text-headline-sm font-bold text-text-primary">
                {activeGroups}
              </p>
              <p className="mt-0.5 text-label-sm text-text-muted">กลุ่ม</p>
            </div>
            <div className="px-2">
              <p className="money text-headline-sm font-bold text-text-primary">
                {totalBills}
              </p>
              <p className="mt-0.5 text-label-sm text-text-muted">บิลทั้งหมด</p>
            </div>
            <div className="px-2">
              <p className="money text-headline-sm font-bold text-text-primary">
                {settledCount}
              </p>
              <p className="mt-0.5 text-label-sm text-text-muted">เคลียร์แล้ว</p>
            </div>
          </div>

          {/* Standout Emerald-Teal Payment Card */}
          <div className="relative mt-4 overflow-hidden rounded-2xl border border-teal-500/30 bg-gradient-to-br from-[#0d9488] via-[#0f766e] to-[#115e59] p-4.5 text-white shadow-hero dark:border-teal-400/35">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/20 bg-white/15 text-white backdrop-blur-xs">
                  <Icon name="account_balance_wallet" size={20} />
                </span>
                <div className="min-w-0">
                  <h2 className="truncate text-title-md font-bold text-white">
                    ช่องทางรับเงินโอน
                  </h2>
                  <span
                    className={cn(
                      "mt-0.5 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                      hasPaymentInfo
                        ? "border-emerald-200/40 bg-emerald-300/20 text-emerald-50"
                        : "border-amber-300/40 bg-amber-400/25 text-amber-50",
                    )}
                  >
                    <Icon
                      name={hasPaymentInfo ? "check_circle" : "error"}
                      size={12}
                    />
                    {hasPaymentInfo ? "พร้อมรับโอน" : "ยังไม่ตั้งค่า"}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={openPaymentSettings}
                className="press ring-focus inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-xl bg-white px-3 text-label-sm font-bold text-[#0f766e] shadow-soft transition-colors hover:bg-teal-50"
              >
                <Icon name="edit" size={15} />
                <span>ตั้งค่า</span>
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/15 pt-3.5">
              <div className="min-w-0">
                <p className="text-[11px] text-teal-100/80">
                  พร้อมเพย์ (PromptPay)
                </p>
                <p className="money mt-0.5 truncate text-label-lg font-bold text-white">
                  {paymentProfile.promptPay
                    ? formatPromptPayId(paymentProfile.promptPay)
                    : "—"}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-teal-100/80">ธนาคาร</p>
                <p className="mt-0.5 truncate text-label-md font-semibold text-white">
                  {paymentProfile.accountNumber
                    ? paymentProfile.bank || bankLabel
                    : "—"}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-teal-100/80">เลขที่บัญชี</p>
                <p className="money mt-0.5 truncate text-label-lg font-bold text-white">
                  {paymentProfile.accountNumber || "—"}
                </p>
              </div>
              <div className="min-w-0">
                <p className="text-[11px] text-teal-100/80">ชื่อบัญชี</p>
                <p className="mt-0.5 truncate text-label-md font-semibold text-white">
                  {paymentProfile.accountName || profile.name}
                </p>
              </div>
            </div>
          </div>

          {/* Clean Floating Shortcut Cards */}
          <div className="mt-3.5 space-y-2.5">
            <Link
              href="/debts"
              className="card-hover press ring-focus group flex items-center justify-between gap-3 rounded-2xl border border-border-subtle/80 bg-surface-container-lowest px-4 py-3.5 shadow-soft"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-fixed text-primary transition-transform duration-150 group-hover:scale-105">
                  <Icon name="payments" size={20} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-label-lg font-semibold text-text-primary">
                    ยอดหนี้และการเคลียร์ยอด
                  </p>
                  <p className="truncate text-label-sm text-text-muted">
                    PromptPay QR และประวัติการโอน
                  </p>
                </div>
              </div>
              <Icon
                name="chevron_right"
                size={19}
                className="shrink-0 text-outline transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary"
              />
            </Link>

            <Link
              href="/history"
              className="card-hover press ring-focus group flex items-center justify-between gap-3 rounded-2xl border border-border-subtle/80 bg-surface-container-lowest px-4 py-3.5 shadow-soft"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface-container-low text-on-surface-variant transition-transform duration-150 group-hover:scale-105">
                  <Icon name="history" size={20} />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-label-lg font-semibold text-text-primary">
                    ประวัติค่าใช้จ่าย
                  </p>
                  <p className="truncate text-label-sm text-text-muted">
                    สรุปยอดรายเดือนและบิลย้อนหลัง
                  </p>
                </div>
              </div>
              <Icon
                name="chevron_right"
                size={19}
                className="shrink-0 text-outline transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-primary"
              />
            </Link>
          </div>
        </section>
      </main>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        centered
        size="sm"
        title="แก้ไขชื่อแสดงผล"
        footer={
          <div className="flex gap-2.5">
            <Button
              variant="secondary"
              fullWidth
              onClick={() => setEditOpen(false)}
              disabled={savingProfile}
            >
              ยกเลิก
            </Button>
            <Button
              fullWidth
              onClick={saveProfile}
              loading={savingProfile}
              disabled={savingProfile}
            >
              บันทึก
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Field label="ชื่อที่ใช้แสดง" htmlFor="profile-name">
            <TextInput
              id="profile-name"
              value={editName}
              autoFocus
              onChange={(event) => setEditName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void saveProfile();
              }}
            />
          </Field>
          <Field label="อีเมล" htmlFor="profile-email">
            <TextInput
              id="profile-email"
              type="email"
              value={profile.email}
              readOnly
              disabled
            />
          </Field>
        </div>
      </Modal>

      <Modal
        open={paymentOpen}
        onClose={() => setPaymentOpen(false)}
        size="lg"
        centered
        title="ตั้งค่าช่องทางรับเงิน"
        footer={
          <div className="flex gap-2.5">
            <Button
              variant="secondary"
              fullWidth
              onClick={() => setPaymentOpen(false)}
              disabled={savingPayment}
            >
              ยกเลิก
            </Button>
            <Button
              type="submit"
              form="payment-form"
              fullWidth
              loading={savingPayment}
              disabled={savingPayment}
              icon={<Icon name="save" size={18} />}
            >
              บันทึกข้อมูล
            </Button>
          </div>
        }
      >
        <form id="payment-form" onSubmit={savePayment} className="space-y-4">
          <Field
            label="พร้อมเพย์ (เบอร์มือถือ / บัตร ปชช.)"
            htmlFor="promptpay-input"
            hint={promptPayKindLabel ? `ตรวจพบ${promptPayKindLabel}` : undefined}
          >
            <TextInput
              id="promptpay-input"
              inputMode="tel"
              placeholder="08X-XXX-XXXX"
              value={promptPay}
              onChange={(event) => setPromptPay(event.target.value)}
              className="money"
            />
          </Field>

          {promptPayPreviewPayload ? (
            <div className="flex items-center gap-3.5 rounded-xl border border-primary/20 bg-primary-fixed/50 p-3">
              <PromptPayQr
                payload={promptPayPreviewPayload}
                size={88}
                label="ตัวอย่าง PromptPay QR"
                className="h-24 w-24 shrink-0 rounded-xl p-2 shadow-none"
              />
              <div className="min-w-0 flex-1 space-y-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-surface-container-lowest px-2 py-0.5 text-[11px] font-semibold text-primary">
                  <Icon name="qr_code_2" size={12} />
                  PromptPay QR
                </span>
                <p className="money truncate text-label-lg font-bold text-text-primary">
                  {formatPromptPayId(promptPay)}
                </p>
              </div>
            </div>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="ธนาคาร" htmlFor="bank-select">
              <select
                id="bank-select"
                value={bankId}
                onChange={(event) => setBankId(event.target.value)}
                className={cn(inputBase, "appearance-none")}
              >
                {bankOptions.map((bank) => (
                  <option key={bank.id} value={bank.id}>
                    {bank.label}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="เลขที่บัญชี" htmlFor="account-input">
              <TextInput
                id="account-input"
                inputMode="numeric"
                placeholder="XXX-X-XXXXX-X"
                value={accountNumber}
                onChange={(event) => setAccountNumber(event.target.value)}
                className="money"
              />
            </Field>
          </div>

          <Field label="ชื่อบัญชี" htmlFor="account-name">
            <TextInput
              id="account-name"
              placeholder="ชื่อ-นามสกุลตามบัญชี"
              value={accountName}
              onChange={(event) => setAccountName(event.target.value)}
            />
          </Field>

          <div className="space-y-2 border-t border-border-subtle pt-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-label-lg font-medium text-text-primary">
                รูป QR รับเงินสำรอง{" "}
                <span className="font-normal text-text-muted">(ไม่บังคับ)</span>
              </p>
              {displayQr && (
                <button
                  type="button"
                  onClick={removeQr}
                  className="press rounded-lg px-2 py-1 text-label-sm font-semibold text-you-owe transition-colors hover:bg-you-owe/10"
                >
                  ลบรูป
                </button>
              )}
            </div>

            {displayQr ? (
              <div className="space-y-2">
                <div className="grid place-items-center rounded-xl border border-border-subtle bg-white p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={displayQr}
                    alt="รูป QR รับเงิน"
                    className="max-h-52 w-auto max-w-full object-contain"
                  />
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  fullWidth
                  onClick={() => qrInputRef.current?.click()}
                  icon={<Icon name="upload" size={17} className="text-primary" />}
                >
                  เปลี่ยนรูป QR
                </Button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => qrInputRef.current?.click()}
                className="press flex min-h-20 w-full items-center justify-center gap-3 rounded-xl border border-dashed border-border-subtle bg-surface-container-low/40 px-4 py-3 text-left transition-colors hover:border-primary/40 hover:bg-primary-fixed/25"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-surface-container-lowest text-primary">
                  <Icon name="qr_code_2" size={22} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-label-md font-semibold text-text-primary">
                    อัปโหลดรูป QR จากแอปธนาคาร
                  </span>
                  <span className="block text-label-sm text-text-muted">
                    PNG, JPG หรือ WEBP ไม่เกิน 5 MB
                  </span>
                </span>
              </button>
            )}

            <input
              ref={qrInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleQrFile}
            />
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("file_read_failed"));
    reader.readAsDataURL(file);
  });
}
