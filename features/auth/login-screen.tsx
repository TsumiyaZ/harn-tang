"use client";

import { useEffect, useRef, type MouseEvent } from "react";
import { useToast } from "@/components/ui/toast";
import { Icon } from "@/components/ui/icon";
import { ThemeToggle } from "@/components/ui/theme-toggle";

const errorMessages: Record<string, string> = {
  google_denied: "ยกเลิกการเข้าสู่ระบบด้วย Google แล้ว",
  invalid_state: "เซสชันการเข้าสู่ระบบหมดอายุ กรุณาลองใหม่อีกครั้ง",
  not_configured: "ยังไม่ได้ตั้งค่า GOOGLECLIENT_ID / GOOGLECLIENT_SECRET ใน .env",
  exchange_failed: "เชื่อมต่อกับ Google ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
  invalid_token: "ข้อมูลบัญชี Google ไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง",
};

const highlights = [
  { icon: "photo_camera", label: "สแกนใบเสร็จด้วย AI แยกเมนูอัตโนมัติ" },
  { icon: "balance", label: "หักลบกลบหนี้เหลือยอดเดียวต่อคน" },
  { icon: "qr_code_2", label: "สร้าง PromptPay QR ระบุยอดให้ทันที" },
];

function GoogleMark() {
  return (
    <svg aria-hidden="true" className="h-5 w-5 shrink-0" viewBox="0 0 24 24">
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
    <main className="relative flex min-h-dvh flex-col items-center justify-center bg-surface px-4 py-12">
      <ThemeToggle className="absolute right-4 top-4 border border-border-subtle bg-surface-container-lowest" />

      <div className="animate-fade-up w-full max-w-sm space-y-6">
        <header className="flex flex-col items-center text-center">
          <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-[#2563eb] text-white dark:bg-[#3b82f6]">
            <Icon name="receipt_long" filled size={24} />
          </div>
          <h1 className="text-headline-lg text-text-primary">
            หารตังค์ <span className="font-medium text-text-muted">Harn-Tang</span>
          </h1>
          <p className="mt-1.5 text-body-md text-text-muted">
            หารบิลกับเพื่อนและเคลียร์ยอดจบในที่เดียว
          </p>
        </header>

        <section className="rounded-2xl border border-border-subtle bg-surface-container-lowest p-6 shadow-soft">
          <div className="mb-5 text-center">
            <h2 className="text-headline-sm text-text-primary">
              เริ่มต้นใช้งาน
            </h2>
            <p className="mt-1 text-body-md text-text-muted">
              เข้าสู่ระบบด้วยบัญชี Google เพื่อสร้างหรือเข้าร่วมกลุ่ม
            </p>
          </div>

          <a
            href="/api/auth/google"
            onClick={handleGoogleClick}
            className="press ring-focus flex min-h-12 w-full items-center justify-center gap-3 rounded-xl border border-border-subtle bg-surface-container-lowest px-4 text-label-lg font-semibold text-text-primary shadow-soft transition-colors hover:border-outline-variant hover:bg-surface-container-low/70"
          >
            <GoogleMark />
            <span>ดำเนินการต่อด้วย Google</span>
          </a>

          <ul className="mt-6 space-y-2.5 border-t border-border-subtle pt-5">
            {highlights.map((item) => (
              <li
                key={item.icon}
                className="flex items-center gap-2.5 text-label-md text-on-surface-variant"
              >
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-surface-container-low text-primary">
                  <Icon name={item.icon} size={16} />
                </span>
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        </section>

        <p className="text-center text-label-sm leading-relaxed text-text-muted">
          การเข้าใช้งานถือว่าคุณยอมรับข้อกำหนดการใช้งานและนโยบายความเป็นส่วนตัว
        </p>
      </div>
    </main>
  );
}
