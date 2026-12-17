"use client";

import { usePathname } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { Icon } from "@/components/ui/icon";
import { PageSkeleton } from "./page-skeleton";
import type { ReactNode } from "react";
import { BottomNav } from "./bottom-nav";
import { DesktopSidebar } from "./desktop-nav";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { loading, error } = useApp();
  const hideMobileNav =
    pathname.includes("/add-bill") || pathname.startsWith("/bills/");

  if (loading) {
    return <PageSkeleton label="กำลังโหลดข้อมูลของคุณ..." />;
  }

  if (error) {
    return (
      <div className="grid min-h-dvh place-items-center bg-surface px-6">
        <div className="w-full max-w-sm rounded-2xl border border-border-subtle bg-surface-container-lowest p-6 text-center shadow-soft">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-you-owe/10 text-you-owe">
            <Icon name="wifi_off" size={24} />
          </span>
          <p className="mt-3 text-title-md font-semibold text-text-primary">
            โหลดข้อมูลไม่สำเร็จ
          </p>
          <p className="mt-1 text-body-md leading-relaxed text-text-muted">
            การเชื่อมต่อขัดข้องหรือเซสชันหมดอายุ ลองโหลดหน้าอีกครั้ง
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="press mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#2563eb] px-4 text-label-lg font-semibold text-white transition-colors hover:bg-[#1d4ed8]"
          >
            <Icon name="refresh" size={18} />
            ลองอีกครั้ง
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh bg-surface text-text-primary">
      <DesktopSidebar />
      <div
        className={
          hideMobileNav
            ? "flex min-w-0 flex-1 flex-col"
            : "flex min-w-0 flex-1 flex-col pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-8"
        }
      >
        {children}
      </div>
      {!hideMobileNav && <BottomNav />}
    </div>
  );
}
