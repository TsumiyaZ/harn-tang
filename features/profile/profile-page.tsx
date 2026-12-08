"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { AppHeader } from "@/components/layout/app-header";
import { AppShell } from "@/components/layout/app-shell";
import { Avatar } from "@/components/ui/avatar";
import { Button, IconButton } from "@/components/ui/button";
import { Field, TextInput, inputBase } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useToast } from "@/components/ui/toast";
import { bankOptions } from "@/lib/bank-options";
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
    bankOptions.find((bank) => bank.id === bankId)?.label ?? bankOptions[0].label;

  const hasPaymentInfo = Boolean(
    paymentProfile.promptPay.trim() ||
      paymentProfile.accountNumber.trim() ||
      paymentProfile.qrImage,
  );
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
      <AppHeader
        variant="brand"
        active="profile"
        showDesktopNav
        showNotifications
      />

      <main className="mx-auto w-full max-w-5xl space-y-4 px-4 pb-8 pt-4 md:space-y-6 md:pt-7">
        <section className="relative rounded-2xl border border-border-subtle bg-surface-card p-4 md:p-6">
          <div className="flex items-start gap-3.5 pr-11 sm:items-center sm:gap-4 sm:pr-0">
            <div className="relative shrink-0">
              <Avatar
                name={profile.name}
                tone={profile.tone}
                src={profile.avatarUrl}
                size="2xl"
              />
              <span className="absolute bottom-0 right-0 grid h-6 w-6 place-items-center rounded-full border-2 border-surface-container-lowest bg-owed-to-you text-emerald-950">
                <Icon name="check" size={13} />
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h1 className="min-w-0 truncate text-headline-sm font-bold text-text-primary sm:text-headline-md">
                  {profile.name}
                </h1>
                <span className="hidden shrink-0 items-center rounded-full bg-primary-fixed px-2 py-0.5 text-label-sm font-semibold text-primary sm:inline-flex">
                  ยืนยันตัวตนแล้ว
                </span>
              </div>
              <p className="mt-0.5 truncate text-body-md text-on-surface-variant">
                {profile.email}
              </p>
            </div>
            <div className="hidden shrink-0 sm:block">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setEditName(profile.name);
                  setEditOpen(true);
                }}
                icon={<Icon name="edit" size={17} />}
              >
                แก้ไขโปรไฟล์
              </Button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="whitespace-nowrap rounded-lg bg-surface-container-lowest px-2 py-0.5 text-label-sm text-on-surface-variant">
              {activeGroups} กลุ่ม
            </span>
            <span className="whitespace-nowrap rounded-lg bg-surface-container-lowest px-2 py-0.5 text-label-sm text-on-surface-variant">
              {totalBills} บิล
            </span>
            <span className="whitespace-nowrap rounded-lg bg-surface-container-lowest px-2 py-0.5 text-label-sm text-on-surface-variant">
              เคลียร์แล้ว {settledCount} ครั้ง
            </span>
          </div>

          <div className="absolute right-3 top-3 sm:hidden">
            <IconButton
              icon="edit"
              label="แก้ไขโปรไฟล์"
              variant="secondary"
              size={18}
              onClick={() => {
                setEditName(profile.name);
                setEditOpen(true);
              }}
            />
          </div>
        </section>

        <section className="relative overflow-hidden rounded-2xl bg-brand-gradient p-4 text-on-primary shadow-[0_14px_34px_rgba(37,99,235,0.25)] md:p-5">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-on-primary/10" />
          <div className="pointer-events-none absolute -bottom-12 -left-8 h-32 w-32 rounded-full bg-on-primary/10" />
          <div className="relative z-10">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-label-sm text-on-primary/80">
                  ช่องทางรับเงินโอน
                </p>
                <p className="mt-0.5 truncate text-title-md font-bold">
                  {paymentProfile.bank || bankLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={openPaymentSettings}
                className="press inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-on-primary/25 bg-on-primary/15 px-2.5 text-label-sm font-semibold text-on-primary transition-colors hover:bg-on-primary/25"
              >
                <Icon name="settings" size={14} />
                ตั้งค่า
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-3 border-t border-on-primary/20 pt-2.5">
              <div>
                <p className="text-label-sm text-on-primary/75">
                  พร้อมเพย์ (PromptPay)
                </p>
                <p className="money mt-0.5 truncate text-label-lg font-bold">
                  {paymentProfile.promptPay || "-"}
                </p>
              </div>
              <div>
                <p className="text-label-sm text-on-primary/75">เลขที่บัญชี</p>
                <p className="money mt-0.5 truncate text-label-lg font-bold">
                  {paymentProfile.accountNumber || "-"}
                </p>
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
              <span className="min-w-0 truncate text-label-sm text-on-primary/80">
                ชื่อบัญชี: {paymentProfile.accountName || profile.name}
              </span>
              <span
                className={cn(
                  "inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-0.5 text-label-sm",
                  hasPaymentInfo
                    ? "bg-on-primary/15"
                    : "border border-amber-200/50 bg-amber-200/20 text-amber-50",
                )}
              >
                <Icon
                  name={hasPaymentInfo ? "verified" : "error"}
                  size={13}
                />
                {hasPaymentInfo ? "พร้อมรับโอน" : "ยังไม่ตั้งค่า"}
              </span>
            </div>

            <button
              type="button"
              onClick={openPaymentSettings}
              className="press mt-3 flex h-12 w-full items-center gap-2.5 rounded-xl border border-on-primary/20 bg-on-primary/10 px-3 text-left transition-colors hover:bg-on-primary/15"
            >
              {paymentProfile.qrImage ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={paymentProfile.qrImage}
                  alt="QR รับเงิน"
                  className="h-8 w-8 shrink-0 rounded-lg bg-white object-contain p-0.5"
                />
              ) : (
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-on-primary/15">
                  <Icon name="qr_code_2" size={17} />
                </span>
              )}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-label-md font-semibold">
                  {paymentProfile.qrImage
                    ? "มีรูป QR รับเงินแล้ว"
                    : "เพิ่มรูป QR รับเงิน"}
                </span>
                <span className="block truncate text-[11px] leading-tight text-on-primary/70">
                  {paymentProfile.qrImage
                    ? "แตะเพื่อเปลี่ยนหรือลบรูป"
                    : "อัปโหลดรูป QR จากแอปธนาคาร"}
                </span>
              </span>
              <Icon
                name="chevron_right"
                size={18}
                className="shrink-0 opacity-70"
              />
            </button>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-border-subtle bg-surface-container-lowest p-4">
            <h2 className="text-title-md font-semibold text-text-primary">
              การแจ้งเตือน
            </h2>
            <div className="mt-2 divide-y divide-border-subtle">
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

          <div className="rounded-2xl border border-border-subtle bg-surface-container-lowest p-4">
            <h2 className="text-title-md font-semibold text-text-primary">
              การตั้งค่าบัญชี
            </h2>
            <div className="mt-2 divide-y divide-border-subtle">
              <div className="flex items-center gap-3 py-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary-fixed text-primary">
                  <Icon name="contrast" size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-label-lg font-semibold text-text-primary">
                    ธีมหน้าจอ
                  </span>
                  <span className="block text-label-md text-text-muted">
                    สลับโหมดสว่าง / มืดได้ทุกหน้า
                  </span>
                </span>
                <ThemeToggle
                  withLabel
                  className="h-9 min-h-9 gap-1.5 border border-border-subtle bg-surface-card px-2.5 text-label-md"
                />
              </div>

              <button
                type="button"
                onClick={logout}
                className="press flex w-full items-center gap-3 py-3 text-left"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-you-owe/10 text-you-owe">
                  <Icon name="logout" size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-label-lg font-semibold text-you-owe">
                    ออกจากระบบ
                  </span>
                  <span className="block text-label-md text-text-muted">
                    กลับไปหน้าเข้าสู่ระบบ
                  </span>
                </span>
                <Icon name="chevron_right" size={18} className="text-outline" />
              </button>
            </div>
          </div>
        </section>

        <p className="pb-2 text-center text-label-md text-text-muted">
          หารตังค์ เวอร์ชัน 1.0 · ข้อมูลซิงก์กับ Supabase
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
          <div className="flex gap-2">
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
        title="ตั้งค่าการรับเงิน"
        description="แนบรูป QR หรือกรอกบัญชี/พร้อมเพย์ที่เพื่อนใช้โอนคืน"
        footer={
          <div className="flex gap-2">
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
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-label-lg font-semibold text-text-primary">
                รูป QR รับเงินของฉัน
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
                    className="max-h-56 w-auto max-w-full object-contain"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => qrInputRef.current?.click()}
                  className="press flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface-container-lowest px-3 text-label-md font-semibold text-text-primary transition-colors hover:border-primary/40 hover:bg-surface-container-low"
                >
                  <Icon name="upload" size={17} className="text-primary" />
                  เปลี่ยนรูป QR
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => qrInputRef.current?.click()}
                className="press flex min-h-24 w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-border-subtle bg-surface-container-low/50 px-4 py-4 text-center transition-colors hover:border-primary/40 hover:bg-primary-fixed/30"
              >
                <span className="grid h-11 w-11 place-items-center rounded-full bg-primary-fixed text-primary">
                  <Icon name="qr_code_2" size={24} />
                </span>
                <span className="text-label-md font-semibold text-text-primary">
                  อัปโหลดรูป QR รับเงิน
                </span>
                <span className="text-label-sm leading-relaxed text-text-muted">
                  ใช้รูป QR จากแอปธนาคารหรือพร้อมเพย์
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
            <p className="text-label-sm text-text-muted">
              รองรับไฟล์ PNG, JPG หรือ WEBP ขนาดไม่เกิน 5 MB
            </p>
          </div>

          <Field
            label="เบอร์พร้อมเพย์ / เลขบัตรประชาชน"
            htmlFor="promptpay-input"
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

          <Field label="ชื่อบัญชี" htmlFor="account-name">
            <TextInput
              id="account-name"
              placeholder="ชื่อ-นามสกุลตามบัญชี"
              value={accountName}
              onChange={(event) => setAccountName(event.target.value)}
            />
          </Field>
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
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-surface-card text-on-surface-variant">
        <Icon name={icon} size={18} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-label-lg font-semibold text-text-primary">{title}</p>
        <p className="text-label-md text-text-muted">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={onChange}
        className={cn(
          "relative h-7 w-12 shrink-0 rounded-full transition-colors",
          checked ? "bg-primary-container" : "bg-surface-container-high",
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
