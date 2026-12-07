"use client";

import { useEffect, useRef, type MouseEvent } from "react";
import { useToast } from "@/components/ui/toast";
import { Icon } from "@/components/ui/icon";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

const errorMessages: Record<string, string> = {
  google_denied: "ยกเลิกการเข้าสู่ระบบด้วย Google แล้ว",
  invalid_state: "เซสชันการเข้าสู่ระบบหมดอายุ กรุณาลองใหม่อีกครั้ง",
  not_configured: "ยังไม่ได้ตั้งค่า GOOGLECLIENT_ID / GOOGLECLIENT_SECRET ใน .env",
  exchange_failed: "เชื่อมต่อกับ Google ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
  invalid_token: "ข้อมูลบัญชี Google ไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง",
};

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
  const toast = useToast();
  const reportedRef = useRef(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const error = params.get("error");

    if (error && !reportedRef.current) {
      reportedRef.current = true;
      toast(errorMessages[error] ?? "เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่", "error");
    }
  }, [toast]);

  function handleGoogleClick(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next");
    const isSafeNext =
      next !== null && next.startsWith("/") && !next.startsWith("//");
    window.location.href = isSafeNext
      ? `/api/auth/google?next=${encodeURIComponent(next)}`
      : "/api/auth/google";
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
          <div className="mb-5 text-center">
            <h2 className="text-headline-sm font-bold text-text-primary">
              เข้าสู่ระบบ
            </h2>
            <p className="mt-1 text-body-md leading-relaxed text-on-surface-variant">
              ใช้บัญชี Google ของคุณเพื่อเริ่มต้นใช้งาน
            </p>
          </div>

          <a
            href="/api/auth/google"
            onClick={handleGoogleClick}
            className="press ring-focus inline-flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-border-subtle bg-surface-container-lowest text-label-lg font-semibold text-text-primary transition-colors hover:border-primary/35 hover:bg-surface-card"
          >
            <GoogleMark />
            <span>ดำเนินการต่อด้วย Google</span>
          </a>

          <p className="mt-3 text-center text-label-md text-text-muted">
            ระบบจะพาไปหน้าเลือกบัญชี Google เพื่อยืนยันตัวตน
          </p>

          <p className="mt-5 text-center text-[11px] leading-relaxed text-text-muted">
            การเข้าใช้งานถือว่าคุณยอมรับ{" "}
            <span className="font-semibold text-primary">ข้อกำหนดการใช้งาน</span>{" "}
            และ{" "}
            <span className="font-semibold text-primary">นโยบายความเป็นส่วนตัว</span>
          </p>
        </div>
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
    </main>
  );
}
