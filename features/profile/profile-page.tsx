"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { AppHeader } from "@/components/layout/app-header";
import { AppShell } from "@/components/layout/app-shell";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field, TextInput, inputBase } from "@/components/ui/form";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useToast } from "@/components/ui/toast";
import { bankOptions } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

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
    resetDemo,
  } = useApp();

  const [promptPay, setPromptPay] = useState(paymentProfile.promptPay);
  const [bankId, setBankId] = useState(paymentProfile.bankId);
  const [accountNumber, setAccountNumber] = useState(
    paymentProfile.accountNumber,
  );
  const [accountName, setAccountName] = useState(paymentProfile.accountName);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState(profile.name);
  const [editEmail, setEditEmail] = useState(profile.email);
  const [notifications, setNotifications] = useState(true);
  const [lineAlerts, setLineAlerts] = useState(false);

  const bankLabel =
    bankOptions.find((bank) => bank.id === bankId)?.label ?? bankOptions[0].label;

  const totalBills = bills.length;
  const activeGroups = groups.filter((group) =>
    group.memberIds.includes(currentUserId),
  ).length;
  const settledCount = ledger.filter(
    (entry) => entry.kind === "settlement",
  ).length;

  function savePayment(event: FormEvent) {
    event.preventDefault();
    if (!promptPay.trim()) {
      toast("กรอกเบอร์พร้อมเพย์ก่อนนะ", "error");
      return;
    }
    if (!accountNumber.trim()) {
      toast("กรอกเลขที่บัญชีก่อนนะ", "error");
      return;
    }
    updatePaymentProfile({
      method: "bank",
      promptPay: promptPay.trim(),
      bank: bankLabel,
      bankId,
      accountNumber: accountNumber.trim(),
      accountName: accountName.trim() || profile.name,
    });
    toast("บันทึกข้อมูลการรับเงินเรียบร้อยแล้ว");
  }

  function saveProfile() {
    if (!editName.trim()) {
      toast("กรอกชื่อที่ใช้แสดงก่อนนะ", "error");
      return;
    }
    updateProfile({
      name: editName.trim(),
      email: editEmail.trim(),
    });
    setEditOpen(false);
    toast("อัปเดตโปรไฟล์แล้ว");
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

  function reset() {
    resetDemo();
    toast("รีเซ็ตข้อมูลตัวอย่างแล้ว", "info");
    router.push("/groups");
  }

  return (
    <AppShell>
      <AppHeader
        variant="brand"
        active="profile"
        showDesktopNav
        showNotifications
      />

      <main className="mx-auto w-full max-w-5xl space-y-6 px-4 pb-8 pt-5 md:pt-7">
        <section className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-surface-card p-4 sm:flex-row sm:items-center md:p-6">
          <div className="relative shrink-0">
            <Avatar
              name={profile.name}
              tone={profile.tone}
              src={profile.avatarUrl}
              size="2xl"
            />
            <span className="absolute -bottom-0.5 -right-0.5 grid h-6 w-6 place-items-center rounded-full border-2 border-surface-container-lowest bg-owed-to-you text-emerald-950">
              <Icon name="check" size={13} />
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-headline-md font-bold text-text-primary">
                {profile.name}
              </h1>
              <span className="rounded-full bg-primary-fixed px-2.5 py-0.5 text-label-sm font-semibold text-primary">
                ยืนยันตัวตนแล้ว
              </span>
            </div>
            <p className="mt-0.5 truncate text-body-md text-on-surface-variant">
              {profile.email}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-lg bg-surface-container-lowest px-2.5 py-1 text-label-md text-on-surface-variant">
                {activeGroups} กลุ่ม
              </span>
              <span className="rounded-lg bg-surface-container-lowest px-2.5 py-1 text-label-md text-on-surface-variant">
                {totalBills} บิล
              </span>
              <span className="rounded-lg bg-surface-container-lowest px-2.5 py-1 text-label-md text-on-surface-variant">
                เคลียร์แล้ว {settledCount} ครั้ง
              </span>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setEditName(profile.name);
              setEditEmail(profile.email);
              setEditOpen(true);
            }}
            icon={<Icon name="edit" size={17} />}
          >
            แก้ไขโปรไฟล์
          </Button>
        </section>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
          <section className="lg:col-span-5">
            <div className="relative overflow-hidden rounded-2xl bg-brand-gradient p-5 text-on-primary shadow-[0_14px_34px_rgba(37,99,235,0.25)] md:p-6">
              <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-on-primary/10" />
              <div className="pointer-events-none absolute -bottom-12 -left-8 h-32 w-32 rounded-full bg-on-primary/10" />
              <div className="relative z-10 space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-label-sm text-on-primary/80">
                      ช่องทางรับเงินโอน (PromptPay / บัญชีธนาคาร)
                    </p>
                    <p className="mt-1 text-title-md font-bold">{bankLabel}</p>
                  </div>
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-on-primary/15">
                    <Icon name="qr_code_2" size={22} />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 border-t border-on-primary/20 pt-2">
                  <div>
                    <p className="text-label-sm text-on-primary/75">
                      พร้อมเพย์ (PromptPay)
                    </p>
                    <p className="money mt-0.5 text-label-lg font-bold">
                      {promptPay || "-"}
                    </p>
                  </div>
                  <div>
                    <p className="text-label-sm text-on-primary/75">
                      เลขที่บัญชี
                    </p>
                    <p className="money mt-0.5 text-label-lg font-bold">
                      {accountNumber || "-"}
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-label-sm text-on-primary/80">
                    ชื่อบัญชี: {accountName || profile.name}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-on-primary/15 px-2.5 py-1 text-label-sm">
                    <Icon name="verified" size={14} />
                    พร้อมรับโอน
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 space-y-2 rounded-2xl border border-border-subtle bg-surface-container-lowest p-4">
              <p className="text-label-lg font-semibold text-text-primary">
                ทำไมต้องตั้งช่องทางรับเงิน?
              </p>
              <p className="text-body-md leading-relaxed text-on-surface-variant">
                เมื่อเพื่อนกดเคลียร์ยอด ระบบจะสร้าง PromptPay QR
                พร้อมจำนวนเงินให้อัตโนมัติ ลดการพิมพ์ผิดและโอนผิดคน
              </p>
              <div className="flex items-center gap-1.5 pt-1 text-label-md text-owed-to-you">
                <Icon name="lock" size={15} />
                ข้อมูลบัญชีแสดงเฉพาะเพื่อนที่มียอดหนี้กับคุณ
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-border-subtle bg-surface-card p-4 md:p-6 lg:col-span-7">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h2 className="text-headline-sm text-text-primary">
                  ตั้งค่าการรับเงิน
                </h2>
                <p className="text-body-md text-on-surface-variant">
                  ใช้สำหรับสร้าง QR ตอนเพื่อนโอนคืน
                </p>
              </div>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-fixed text-primary">
                <Icon name="account_balance" size={20} />
              </span>
            </div>

            <form onSubmit={savePayment} className="space-y-4">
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

              <Button
                type="submit"
                size="lg"
                fullWidth
                icon={<Icon name="save" size={19} />}
              >
                บันทึกข้อมูล
              </Button>
            </form>
          </section>
        </div>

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
                description="ส่งสรุปยอดหนี้ทุกวันศุกร์ (mock)"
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
              การตั้งค่า & ข้อมูลเดโม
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
                onClick={reset}
                className="press flex w-full items-center gap-3 py-3 text-left"
              >
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary-fixed text-primary">
                  <Icon name="restart_alt" size={18} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-label-lg font-semibold text-text-primary">
                    รีเซ็ตข้อมูลตัวอย่าง
                  </span>
                  <span className="block text-label-md text-text-muted">
                    กลับไปใช้กลุ่ม บิล และยอดหนี้เริ่มต้น
                  </span>
                </span>
                <Icon name="chevron_right" size={18} className="text-outline" />
              </button>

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
          หารตังค์ เวอร์ชันเดโม 0.1 · ยังไม่เชื่อมต่อฐานข้อมูล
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
            >
              ยกเลิก
            </Button>
            <Button fullWidth onClick={saveProfile}>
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
          <Field label="อีเมล" htmlFor="profile-email">
            <TextInput
              id="profile-email"
              type="email"
              value={editEmail}
              onChange={(event) => setEditEmail(event.target.value)}
            />
          </Field>
        </div>
      </Modal>
    </AppShell>
  );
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
