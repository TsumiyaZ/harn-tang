"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { useToast } from "@/components/ui/toast";
import { debtSummary, pairBalances } from "@/lib/finance";
import { cn } from "@/lib/utils";

type NavKey = "groups" | "history" | "debts" | "profile";

const NAV_ITEMS: { key: NavKey; href: string; label: string }[] = [
  { key: "groups", href: "/groups", label: "หน้าหลัก" },
  { key: "history", href: "/history", label: "ประวัติค่าใช้จ่าย" },
  { key: "debts", href: "/debts", label: "ยอดหนี้" },
  { key: "profile", href: "/profile", label: "ข้อมูลส่วนตัว" },
];

export function NavMenu({ className }: { className?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const { ledger, currentUserId } = useApp();
  const [open, setOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const pairs = useMemo(
    () => pairBalances(ledger, currentUserId),
    [ledger, currentUserId],
  );
  const { youOwe } = useMemo(() => debtSummary(pairs), [pairs]);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }

    function handlePointerDown(event: PointerEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        close();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open, close]);

  const isActive = (key: NavKey) => {
    if (key === "groups") {
      return (
        pathname === "/groups" ||
        pathname.startsWith("/groups/") ||
        pathname.startsWith("/bills/")
      );
    }
    if (key === "history") return pathname.startsWith("/history");
    if (key === "debts") return pathname.startsWith("/debts");
    return pathname.startsWith("/profile");
  };

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    close();
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Ignore network errors and still navigate to the login screen.
    }
    toast("ออกจากระบบแล้ว", "info");
    router.push("/");
    router.refresh();
  }

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? "ปิดเมนู" : "เปิดเมนู"}
        aria-expanded={open}
        aria-haspopup="menu"
        title="เมนู"
        className={cn(
          "press ring-focus inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-text-primary md:h-9 md:w-9",
          open && "bg-surface-container-low text-text-primary",
        )}
      >
        {open ? (
          <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        )}
      </button>

      {open && (
        <nav
          role="menu"
          aria-label="เมนูนำทาง"
          className="animate-scale-in absolute right-0 top-full z-50 mt-2 w-56 origin-top-right rounded-2xl border border-border-subtle bg-surface-container-lowest p-2 shadow-float"
        >
          <div className="space-y-0.5">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.key);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  role="menuitem"
                  aria-current={active ? "page" : undefined}
                  onClick={close}
                  className={cn(
                    "press ring-focus flex w-full items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-body-lg transition-colors",
                    active
                      ? "bg-primary-fixed font-semibold text-primary"
                      : "font-medium text-text-primary hover:bg-surface-container-low",
                  )}
                >
                  <span>{item.label}</span>
                  {item.key === "debts" && pairs.length > 0 && (
                    <span
                      className={cn(
                        "money tabular-nums rounded-full px-2 py-0.5 text-[11px] font-semibold",
                        youOwe > 0.004
                          ? "bg-you-owe/12 text-you-owe"
                          : "bg-owed-to-you/12 text-owed-to-you",
                      )}
                    >
                      {pairs.length}
                    </span>
                  )}
                </Link>
              );
            })}
          </div>

          <div className="my-1.5 border-t border-border-subtle/80" />

          <button
            type="button"
            role="menuitem"
            disabled={loggingOut}
            onClick={() => void handleLogout()}
            className="press ring-focus flex w-full items-center rounded-xl px-4 py-2.5 text-left text-body-lg font-medium text-text-primary transition-colors hover:bg-you-owe/10 hover:text-you-owe disabled:opacity-60"
          >
            ออกจากระบบ
          </button>
        </nav>
      )}
    </div>
  );
}
