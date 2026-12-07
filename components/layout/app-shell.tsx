"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { BottomNav } from "./bottom-nav";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const hideNav =
    pathname.includes("/add-bill") || pathname.startsWith("/bills/");

  return (
    <div className="min-h-dvh bg-surface text-text-primary">
      <div className={hideNav ? "pb-0" : "pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-8"}>
        {children}
      </div>
      {!hideNav && <BottomNav />}
    </div>
  );
}
