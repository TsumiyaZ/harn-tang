"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { ArrowRight } from "lucide-react";
import { PageSkeleton } from "@/components/layout/page-skeleton";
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
  const [redirecting, setRedirecting] = useState(false);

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
    setRedirecting(true);
    const params = new URLSearchParams(window.location.search);
    const next = params.get("next");
    const isSafeNext =
      next !== null && next.startsWith("/") && !next.startsWith("//");
    window.location.href = isSafeNext
      ? `/api/auth/google?next=${encodeURIComponent(next)}`
      : "/api/auth/google";
  }

  if (redirecting) {
    return <PageSkeleton label="กำลังเข้าสู่ระบบ..." />;
  }

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-[#f4f8ff] px-4 py-12 dark:bg-[#131a28]">
      {/* Aurora Ocean Mesh Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -left-24 -top-28 h-[28rem] w-[28rem] rounded-full bg-blue-500/22 blur-3xl dark:bg-blue-500/28" />
        <div className="absolute -right-24 top-1/4 h-[26rem] w-[26rem] rounded-full bg-sky-400/22 blur-3xl dark:bg-sky-400/20" />
        <div className="absolute -bottom-32 left-1/3 h-[24rem] w-[24rem] rounded-full bg-indigo-500/18 blur-3xl dark:bg-indigo-500/22" />
        <div
          className="absolute inset-0 opacity-[0.35] dark:opacity-[0.20]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 1px 1px, rgba(37, 99, 235, 0.22) 1px, transparent 0)",
            backgroundSize: "24px 24px",
          }}
        />
      </div>

      {/* Top right theme switch */}
      <div className="fixed right-4 top-4 z-20 md:right-6 md:top-6">
        <ThemeToggle className="rounded-full border border-white/70 bg-white/80 shadow-soft backdrop-blur-md dark:border-slate-600/40 dark:bg-[#1c2536]/85" />
      </div>

      <div className="animate-fade-up relative z-10 w-full max-w-[380px]">
        {/* Soft aura behind login card */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-4 rounded-[2rem] bg-gradient-to-tr from-blue-500/22 via-sky-400/16 to-indigo-500/20 blur-2xl dark:from-blue-500/30 dark:via-sky-400/18 dark:to-indigo-500/22"
        />

        <section className="relative overflow-hidden rounded-3xl border border-white/85 bg-white/88 p-7 shadow-float backdrop-blur-xl sm:p-8 dark:border-slate-600/35 dark:bg-[#1c2536]/88">
          {/* Top gradient accent */}
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-blue-500 via-sky-400 to-indigo-500"
          />

          {/* Soft inner sheen */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-blue-500/[0.07] to-transparent dark:from-blue-400/[0.10]"
          />

          <header className="relative flex flex-col items-center pt-2 text-center">
            <div className="relative mb-4">
              <div
                aria-hidden="true"
                className="absolute -inset-2.5 rounded-3xl bg-blue-500/30 blur-lg dark:bg-blue-500/40"
              />
              <div className="relative grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-[#2563eb] to-[#1d4ed8] text-white shadow-hero dark:from-[#3b82f6] dark:to-[#2563eb]">
                <Icon name="receipt_long" filled size={30} />
              </div>
            </div>

            <h1 className="text-[28px] font-bold leading-tight tracking-tight text-text-primary">
              หารตังค์
            </h1>
          </header>

          <div className="relative mt-7">
            <a
              href="/api/auth/google"
              onClick={handleGoogleClick}
              className="press ring-focus group flex min-h-13 w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-[#2563eb] to-[#1d4ed8] px-5 text-label-lg font-semibold text-white shadow-hero transition-all hover:from-[#1d4ed8] hover:to-[#1e40af] dark:from-[#3b82f6] dark:to-[#2563eb] dark:hover:from-[#2563eb] dark:hover:to-[#1d4ed8]"
            >
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white shadow-xs">
                <GoogleMark />
              </span>
              <span>ดำเนินการต่อด้วย Google</span>
              <ArrowRight
                aria-hidden="true"
                className="h-4 w-4 shrink-0 opacity-80 transition-transform duration-150 group-hover:translate-x-0.5"
                strokeWidth={2.2}
              />
            </a>
          </div>
        </section>
      </div>
    </main>
  );
}
