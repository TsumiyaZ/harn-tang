"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { useToast } from "@/components/ui/toast";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { Field, TextInput } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

type Mode = "login" | "register";

function GoogleMark() {
  return (
    <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24">
      <path
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
        fill="#4285F4"
      />
      <path
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
        fill="#34A853"
      />
      <path
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
        fill="#FBBC05"
      />
      <path
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
        fill="#EA4335"
      />
    </svg>
  );
}

export function LoginScreen() {
  const router = useRouter();
  const toast = useToast();
  const { profile, updateProfile } = useApp();

  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});

  function switchMode(next: Mode) {
    setMode(next);
    setErrors({});
  }

  function fillDemo() {
    setName("ต้น (Ton)");
    setEmail("ton.k@example.com");
    setPassword("demo1234");
    setConfirm("demo1234");
    setErrors({});
    toast("เติมบัญชีตัวอย่างให้แล้ว กดเข้าสู่ระบบได้เลย", "info");
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (mode === "register" && !name.trim()) {
      nextErrors.name = "กรุณากรอกชื่อที่ใช้แสดง";
    }
    if (!email.trim()) {
      nextErrors.email = "กรุณากรอกอีเมล";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = "รูปแบบอีเมลยังไม่ถูกต้อง";
    }
    if (!password) {
      nextErrors.password = "กรุณากรอกรหัสผ่าน";
    } else if (password.length < 4) {
      nextErrors.password = "รหัสผ่านต้องมีอย่างน้อย 4 ตัวอักษร";
    }
    if (mode === "register" && confirm !== password) {
      nextErrors.confirm = "รหัสผ่านทั้งสองช่องไม่ตรงกัน";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    if (mode === "register") {
      updateProfile({
        name: name.trim() || profile.name,
        email: email.trim(),
      });
    }

    await new Promise((resolve) => setTimeout(resolve, 650));
    toast(
      mode === "login" ? "เข้าสู่ระบบสำเร็จ ยินดีต้อนรับ!" : "สมัครสมาชิกสำเร็จ!",
      "success",
    );
    router.push("/groups");
  }

  function handleForgot(event: FormEvent) {
    event.preventDefault();
    if (!forgotEmail.trim()) {
      toast("กรอกอีเมลก่อนนะ", "error");
      return;
    }
    setForgotOpen(false);
    setForgotEmail("");
    toast("ส่งลิงก์รีเซ็ตรหัสผ่านแล้ว (mock)", "success");
  }

  return (
    <main className="relative min-h-dvh overflow-hidden bg-surface px-4 py-8 sm:py-12">
      <ThemeToggle className="absolute right-4 top-4 z-20 bg-surface-container-lowest/80 shadow-soft backdrop-blur-md" />

      {/* Ambient background */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-primary-fixed/70 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-20 top-40 h-64 w-64 rounded-full bg-tertiary-fixed/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-ocean-blue-light/10 blur-3xl"
      />

      <div className="relative mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-md flex-col justify-center">
        <header className="animate-fade-up mb-7 flex flex-col items-center text-center">
          <div className="mb-4 grid h-16 w-16 place-items-center rounded-2xl bg-brand-gradient text-on-primary shadow-[0_14px_30px_rgba(37,99,235,0.35)]">
            <Icon name="receipt_long" filled size={32} />
          </div>
          <h1 className="text-headline-lg text-text-primary">
            Harn-Tang <span className="text-primary">(หารตังค์)</span>
          </h1>
          <p className="mt-1.5 max-w-xs text-body-md leading-relaxed text-on-surface-variant">
            สร้างกลุ่ม ถ่ายบิล หารตังค์กับเพื่อนจบในไม่กี่แตะ
          </p>
        </header>

        <div
          className="animate-fade-up rounded-[26px] border border-border-subtle bg-surface-container-lowest/90 p-4 shadow-[0_24px_70px_rgba(15,23,42,0.08)] backdrop-blur sm:p-6"
          style={{ animationDelay: "60ms" }}
        >
          <div
            role="tablist"
            aria-label="โหมดการเข้าสู่ระบบ"
            className="mb-5 flex items-center gap-1 rounded-xl border border-border-subtle bg-surface-card p-1"
          >
            {(
              [
                { key: "login", label: "เข้าสู่ระบบ" },
                { key: "register", label: "สมัครสมาชิก" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={mode === tab.key}
                onClick={() => switchMode(tab.key)}
                className={cn(
                  "press h-11 flex-1 rounded-lg text-label-lg font-semibold transition-all",
                  mode === tab.key
                    ? "bg-surface-container-lowest text-primary shadow-sm"
                    : "text-on-surface-variant hover:text-text-primary",
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {mode === "register" && (
              <Field label="ชื่อที่ใช้แสดง" htmlFor="name" error={errors.name}>
                <TextInput
                  id="name"
                  autoComplete="name"
                  placeholder="เช่น ต้น (Ton)"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </Field>
            )}

            <Field label="อีเมล" htmlFor="email" error={errors.email}>
              <TextInput
                id="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="name@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </Field>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="password"
                  className="text-label-lg font-semibold text-text-primary"
                >
                  รหัสผ่าน
                </label>
                {mode === "login" && (
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(email);
                      setForgotOpen(true);
                    }}
                    className="rounded py-0.5 text-label-md font-semibold text-primary hover:underline"
                  >
                    ลืมรหัสผ่าน?
                  </button>
                )}
              </div>
              <div className="relative">
                <TextInput
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  placeholder="••••••••"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="pr-12"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                  onClick={() => setShowPassword((value) => !value)}
                  className="press absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary"
                >
                  <Icon
                    name={showPassword ? "visibility" : "visibility_off"}
                    size={20}
                  />
                </button>
              </div>
              {errors.password && (
                <p className="text-label-md font-medium text-you-owe">
                  {errors.password}
                </p>
              )}
            </div>

            {mode === "register" && (
              <div className="animate-fade-up space-y-1.5">
                <label
                  htmlFor="confirm"
                  className="text-label-lg font-semibold text-text-primary"
                >
                  ยืนยันรหัสผ่าน
                </label>
                <div className="relative">
                  <TextInput
                    id="confirm"
                    type={showConfirm ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="••••••••"
                    value={confirm}
                    onChange={(event) => setConfirm(event.target.value)}
                    className="pr-12"
                  />
                  <button
                    type="button"
                    aria-label={showConfirm ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
                    onClick={() => setShowConfirm((value) => !value)}
                    className="press absolute right-1 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary"
                  >
                    <Icon
                      name={showConfirm ? "visibility" : "visibility_off"}
                      size={20}
                    />
                  </button>
                </div>
                {errors.confirm && (
                  <p className="text-label-md font-medium text-you-owe">
                    {errors.confirm}
                  </p>
                )}
              </div>
            )}

            <Button
              type="submit"
              size="lg"
              fullWidth
              loading={submitting}
              className="mt-1"
              iconRight={<Icon name="arrow_forward" size={19} />}
            >
              {mode === "login" ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}
            </Button>
          </form>

          {mode === "login" && (
            <button
              type="button"
              onClick={fillDemo}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl py-2 text-label-md font-semibold text-primary transition-colors hover:bg-primary-fixed/40"
            >
              <Icon name="bolt" size={16} filled />
              ใช้บัญชีตัวอย่าง (ต้น / Ton)
            </button>
          )}

          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-border-subtle" />
            <span className="text-label-md text-on-surface-variant">หรือ</span>
            <div className="h-px flex-1 bg-border-subtle" />
          </div>

          <button
            type="button"
            onClick={() =>
              toast("Google Login พร้อมใช้งานเมื่อเชื่อม API Key", "info")
            }
            className="press ring-focus flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-border-subtle bg-surface-container-lowest text-label-lg font-semibold text-text-primary transition-colors hover:bg-surface-card"
          >
            <GoogleMark />
            <span>ดำเนินการต่อด้วย Google</span>
          </button>

          <p className="mt-5 text-center text-[11px] leading-relaxed text-text-muted">
            การเข้าใช้งานถือว่าคุณยอมรับ{" "}
            <span className="font-semibold text-primary">ข้อกำหนดการใช้งาน</span>{" "}
            และ{" "}
            <span className="font-semibold text-primary">นโยบายความเป็นส่วนตัว</span>
          </p>
        </div>

        <p className="mt-6 text-center text-label-md text-text-muted">
          เดโมนี้เป็น mock-up — ยังไม่เชื่อมต่อฐานข้อมูล
        </p>
      </div>

      {/* Decorative floating receipts on desktop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-[5%] top-[24%] hidden w-52 xl:block"
      >
        <div className="animate-float rounded-2xl border border-border-subtle bg-surface-container-lowest p-3.5 shadow-float">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary-fixed text-primary">
              <Icon name="receipt_long" size={17} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-label-md font-semibold text-text-primary">
                บิลชาบูตี้วันศุกร์
              </p>
              <p className="text-label-sm text-text-muted">หาร 4 คน</p>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <div className="flex -space-x-1.5">
              {["ต", "ม", "บ", "พ"].map((initial, index) => (
                <span
                  key={initial}
                  className={cn(
                    "grid h-6 w-6 place-items-center rounded-full border-2 border-surface-container-lowest text-[10px] font-bold",
                    index % 2 === 0
                      ? "bg-primary-fixed text-primary"
                      : "bg-tertiary-fixed text-tertiary",
                  )}
                >
                  {initial}
                </span>
              ))}
            </div>
            <span className="money text-label-lg font-bold text-text-primary">
              ฿1,782
            </span>
          </div>
        </div>
      </div>

      <div
        aria-hidden="true"
        className="pointer-events-none absolute right-[5%] top-[46%] hidden w-48 xl:block"
      >
        <div
          className="animate-float rounded-2xl border border-owed-to-you/20 bg-surface-container-lowest p-3.5 shadow-float"
          style={{ animationDelay: "1.2s" }}
        >
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-owed-to-you/12 text-owed-to-you">
              <Icon name="qr_code_2" size={17} />
            </span>
            <div>
              <p className="text-label-md font-semibold text-text-primary">
                โอนคืนให้ บอส
              </p>
              <p className="text-label-sm text-text-muted">ศูนย์หนี้ทันที</p>
            </div>
          </div>
          <p className="money mt-2 text-headline-sm font-bold text-owed-to-you">
            ฿320.00
          </p>
        </div>
      </div>

      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        size="sm"
        eyebrow="รีเซ็ตรหัสผ่าน"
        title="ลืมรหัสผ่าน?"
        description="กรอกอีเมลที่ใช้สมัคร เราจะส่งลิงก์ตั้งรหัสผ่านใหม่ให้"
        footer={
          <div className="flex gap-2">
            <Button
              variant="secondary"
              fullWidth
              onClick={() => setForgotOpen(false)}
            >
              ยกเลิก
            </Button>
            <Button type="submit" form="forgot-form" fullWidth>
              ส่งลิงก์
            </Button>
          </div>
        }
      >
        <form id="forgot-form" onSubmit={handleForgot}>
          <Field label="อีเมล" htmlFor="forgot-email">
            <TextInput
              id="forgot-email"
              type="email"
              placeholder="name@example.com"
              value={forgotEmail}
              onChange={(event) => setForgotEmail(event.target.value)}
            />
          </Field>
        </form>
      </Modal>
    </main>
  );
}
