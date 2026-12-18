"use client";

import { useApp } from "@/components/providers/app-provider";
import { Icon } from "@/components/ui/icon";
import { PullToRefresh } from "@/components/ui/pull-to-refresh";
import { PageSkeleton } from "./page-skeleton";
import type { ReactNode } from "react";
import { DesktopSidebar } from "./desktop-nav";

export function AppShell({
  children,
  pullToRefresh = true,
}: {
  children: ReactNode;
  pullToRefresh?: boolean;
}) {
  const { loading, error, refresh } = useApp();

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
            className="press mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0d9488] px-4 text-label-lg font-semibold text-white transition-colors hover:bg-[#0f766e]"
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
      <PullToRefresh
        enabled={pullToRefresh}
        onRefresh={refresh}
        className="pb-[max(1.5rem,env(safe-area-inset-bottom))] md:pb-8"
      >
        {children}
      </PullToRefresh>
    </div>
  );
}
