"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { AppHeader } from "@/components/layout/app-header";
import { AppShell } from "@/components/layout/app-shell";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field, TextInput, inputBase } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { PromptPayQr } from "@/components/ui/promptpay-qr";
import { ThemeToggle } from "@/components/ui/theme-toggle";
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
  const router = useRouter();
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
  const [notifications, setNotifications] = useState(true);
  const [lineAlerts, setLineAlerts] = useState(false);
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
  const hasSavedDynamicQr = Boolean(
    buildPromptPayPayload({ promptPay: paymentProfile.promptPay }),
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

  async function logout() {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore network errors; still navigate to the login screen
    }
    toast("ออกจากระบบแล้ว", "info");
    router.push("/");
    router.refresh();
  }

  return (
    <AppShell>
      <AppHeader variant="brand" active="profile" />

      <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 md:px-8 md:py-8">
        <header>
          <p className="text-label-md font-medium text-text-muted">บัญชีผู้ใช้</p>
          <h1 className="mt-0.5 text-headline-lg text-text-primary">
            โปรไฟล์และการรับเงิน
          </h1>
        </header>

        <section className="rounded-2xl border border-border-subtle bg-surface-container-lowest p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
              <Avatar
                name={profile.name}
                tone={profile.tone}
                src={profile.avatarUrl}
                size="2xl"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-headline-md font-bold text-text-primary">
                    {profile.name}
                  </h2>
                  <span className="inline-flex items-center gap-1 rounded-full bg-owed-to-you/12 px-2.5 py-0.5 text-label-sm font-semibold text-owed-to-you">
                    <Icon name="verified" size={13} />
                    Google
                  </span>
                </div>
                <p className="mt-0.5 truncate text-body-md text-text-muted">
                  {profile.email}
                </p>
              </div>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setEditName(profile.name);
                setEditOpen(true);
              }}
              icon={<Icon name="edit" size={16} />}
            >
              แก้ไขชื่อแสดงผล
            </Button>
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2 border-t border-border-subtle/80 pt-4">
            <div>
              <p className="text-label-sm text-text-muted">กลุ่ม</p>
              <p className="money mt-0.5 text-headline-sm font-bold text-text-primary">
                {activeGroups}
              </p>
            </div>
            <div>
              <p className="text-label-sm text-text-muted">บิลทั้งหมด</p>
              <p className="money mt-0.5 text-headline-sm font-bold text-text-primary">
                {totalBills}
              </p>
            </div>
            <div>
              <p className="text-label-sm text-text-muted">เคลียร์ยอดแล้ว</p>
              <p className="money mt-0.5 text-headline-sm font-bold text-text-primary">
                {settledCount}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-border-subtle bg-surface-container-lowest p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-fixed text-primary">
                <Icon name="account_balance_wallet" size={20} />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-headline-sm text-text-primary">
                    ช่องทางรับเงินโอน
                  </h2>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-label-sm font-semibold",
                      hasPaymentInfo
                        ? "bg-owed-to-you/12 text-owed-to-you"
                        : "bg-amber-500/12 text-amber-700 dark:text-amber-300",
                    )}
                  >
                    <Icon
                      name={hasPaymentInfo ? "check_circle" : "error"}
                      size={13}
                    />
                    {hasPaymentInfo ? "พร้อมรับโอน" : "ยังไม่ตั้งค่า"}
                  </span>
                </div>
                <p className="mt-0.5 text-label-md text-text-muted">
                  แสดงให้เพื่อนในกลุ่มตอนกดโอนเคลียร์ยอดหนี้
                </p>
              </div>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={openPaymentSettings}
              icon={<Icon name="settings" size={16} />}
            >
              ตั้งค่า
            </Button>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-4 border-t border-border-subtle/80 pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-label-sm text-text-muted">พร้อมเพย์ (PromptPay)</p>
              <p className="money mt-0.5 truncate text-label-lg font-semibold text-text-primary">
                {paymentProfile.promptPay
                  ? formatPromptPayId(paymentProfile.promptPay)
                  : "—"}
              </p>
            </div>
            <div>
              <p className="text-label-sm text-text-muted">ธนาคาร</p>
              <p className="mt-0.5 truncate text-label-lg font-semibold text-text-primary">
                {paymentProfile.accountNumber ? paymentProfile.bank || bankLabel : "—"}
              </p>
            </div>
            <div>
              <p className="text-label-sm text-text-muted">เลขที่บัญชี</p>
              <p className="money mt-0.5 truncate text-label-lg font-semibold text-text-primary">
                {paymentProfile.accountNumber || "—"}
              </p>
            </div>
            <div>
              <p className="text-label-sm text-text-muted">ชื่อบัญชี</p>
              <p className="mt-0.5 truncate text-label-lg font-semibold text-text-primary">
                {paymentProfile.accountName || profile.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openPaymentSettings}
            className="press ring-focus mt-4 flex min-h-14 w-full items-center gap-3 rounded-xl border border-border-subtle bg-surface-container-low/50 px-3.5 py-2.5 text-left transition-colors hover:border-outline-variant hover:bg-surface-container-low"
          >
            {paymentProfile.qrImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={paymentProfile.qrImage}
                alt="QR รับเงิน"
                className="h-9 w-9 shrink-0 rounded-lg border border-border-subtle bg-white object-contain p-0.5"
              />
            ) : (
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-primary-fixed text-primary">
                <Icon
                  name={hasSavedDynamicQr ? "bolt" : "qr_code_2"}
                  size={19}
                />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-label-md font-semibold text-text-primary">
                {paymentProfile.qrImage && hasSavedDynamicQr
                  ? "Dynamic PromptPay QR + รูป QR สำรอง"
                  : paymentProfile.qrImage
                    ? "มีรูป QR รับเงินแล้ว"
                    : hasSavedDynamicQr
                      ? "พร้อมสร้าง Dynamic PromptPay QR อัตโนมัติ"
                      : "เพิ่มเบอร์พร้อมเพย์หรือรูป QR รับเงิน"}
              </span>
              <span className="block truncate text-label-sm text-text-muted">
                {paymentProfile.qrImage && hasSavedDynamicQr
                  ? "ฝังยอดเงินลง QR อัตโนมัติ · แตะเพื่อแก้ไข"
                  : paymentProfile.qrImage
                    ? "แตะเพื่อเปลี่ยนหรือลบรูป QR"
                    : hasSavedDynamicQr
                      ? "ฝังยอดหนี้อัตโนมัติตอนเพื่อนจ่าย · แตะเพื่อเพิ่มรูป QR สำรอง"
                      : "กรอกพร้อมเพย์เพื่อสร้าง QR ระบุยอดอัตโนมัติ หรืออัปโหลดรูป QR"}
              </span>
            </span>
            <Icon name="chevron_right" size={18} className="shrink-0 text-outline" />
          </button>
        </section>

        <section className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-border-subtle bg-surface-container-lowest p-5">
            <h2 className="text-headline-sm text-text-primary">การแจ้งเตือน</h2>
            <div className="mt-3 divide-y divide-border-subtle">
              <ToggleRow
                icon="notifications"
                title="แจ้งเตือนเมื่อมีบิลใหม่"
                description="ทุกครั้งที่มีคนเพิ่มบิลในกลุ่มของคุณ"
                checked={notifications}
                onChange={() => {
                  setNotifications((value) => !value);
                  toast("อัปเดตการแจ้งเตือนแล้ว", "info");
                }}
              />
              <ToggleRow
                icon="chat"
                title="เตือนผ่าน LINE"
                description="ส่งสรุปยอดหนี้ทุกวันศุกร์ · เร็วๆ นี้"
                checked={lineAlerts}
                onChange={() => {
                  setLineAlerts((value) => !value);
                  toast("อัปเดตการแจ้งเตือน LINE แล้ว", "info");
                }}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-border-subtle bg-surface-container-lowest p-5">
            <h2 className="text-headline-sm text-text-primary">
              การตั้งค่าแอป
            </h2>
            <div className="mt-3 divide-y divide-border-subtle">
              <div className="flex items-center justify-between gap-3 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface-container-low text-on-surface-variant">
                    <Icon name="contrast" size={18} />
                  </span>
                  <div className="min-w-0">
                    <p className="text-label-lg font-semibold text-text-primary">
                      ธีมหน้าจอ
                    </p>
                    <p className="text-label-sm text-text-muted">
                      สลับโหมดสว่าง / มืด
                    </p>
                  </div>
                </div>
                <ThemeToggle
                  withLabel
                  className="border border-border-subtle bg-surface-container-lowest"
                />
              </div>

              <button
                type="button"
                onClick={logout}
                className="press ring-focus flex w-full items-center gap-3 rounded-xl py-3 text-left transition-colors"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-you-owe/10 text-you-owe">
                  <Icon name="logout" size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-label-lg font-semibold text-you-owe">
                    ออกจากระบบ
                  </span>
                  <span className="block text-label-sm text-text-muted">
                    กลับไปหน้าเข้าสู่ระบบ
                  </span>
                </span>
                <Icon name="chevron_right" size={18} className="text-outline" />
              </button>
            </div>
          </div>
        </section>

        <p className="pb-2 text-center text-label-sm text-text-muted">
          หารตังค์ (Harn-Tang) · ข้อมูลซิงก์กับ Supabase
        </p>
      </main>

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        size="sm"
        eyebrow="โปรไฟล์"
        title="แก้ไขข้อมูลส่วนตัว"
        description="ชื่อนี้จะแสดงให้เพื่อนในกลุ่มเห็น"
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
            />
          </Field>
          <Field
            label="อีเมล"
            htmlFor="profile-email"
            hint="อีเมลผูกกับบัญชี Google จึงแก้ไขที่นี่ไม่ได้"
          >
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
        eyebrow="การรับเงิน"
        title="ตั้งค่าช่องทางรับเงิน"
        description="กรอกพร้อมเพย์เพื่อสร้าง QR ระบุยอดอัตโนมัติ หรือเพิ่มบัญชีธนาคาร / รูป QR"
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
            label="เบอร์พร้อมเพย์ / เลขบัตรประชาชน"
            htmlFor="promptpay-input"
            hint={
              promptPayKindLabel
                ? `ตรวจพบ${promptPayKindLabel} · ระบบจะสร้าง Dynamic PromptPay QR ระบุยอดเงินให้อัตโนมัติ`
                : promptPay.trim()
                  ? "กรอกเป็นเบอร์มือถือ 10 หลัก (ขึ้นต้น 0), เลขบัตร ปชช. 13 หลัก หรือ e-Wallet 15 หลัก เพื่อสร้าง QR อัตโนมัติ"
                  : "กรอกเบอร์มือถือ 10 หลัก หรือเลขบัตร ปชช. 13 หลัก เพื่อให้ระบบสร้าง Dynamic QR ระบุยอดอัตโนมัติ"
            }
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
                  <Icon name="bolt" size={12} />
                  Dynamic PromptPay QR พร้อมใช้
                </span>
                <p className="money truncate text-label-lg font-bold text-text-primary">
                  {formatPromptPayId(promptPay)}
                </p>
                <p className="text-label-sm leading-relaxed text-on-surface-variant">
                  ตอนเพื่อนกดจ่ายหนี้ ระบบจะฝังยอดเงินสุทธิลงใน QR นี้ให้สแกนโอนทันที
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

function ToggleRow({
  icon,
  title,
  description,
  checked,
  onChange,
}: {
  icon: string;
  title: string;
  description: string;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <div className="flex items-center gap-3 py-3">
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface-container-low text-on-surface-variant">
        <Icon name={icon} size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-label-lg font-semibold text-text-primary">{title}</p>
        <p className="text-label-sm text-text-muted">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={onChange}
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full transition-colors",
          checked
            ? "bg-[#2563eb] dark:bg-[#3b82f6]"
            : "bg-surface-container-high",
        )}
      >
        <span
          className={cn(
            "absolute top-1 h-5 w-5 rounded-full bg-white shadow-sm transition-all",
            checked ? "left-6" : "left-1",
          )}
        />
      </button>
    </div>
  );
}
