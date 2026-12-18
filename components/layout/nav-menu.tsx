"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { Menu, X } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { billDebts, debtSummary } from "@/lib/finance";
import { cn } from "@/lib/utils";
import { Brand } from "./brand";

const emptySubscribe = () => () => {};

type NavKey = "groups" | "history" | "debts" | "profile";

const NAV_ITEMS: { key: NavKey; href: string; label: string }[] = [
  { key: "groups", href: "/groups", label: "หน้าหลัก" },
  { key: "history", href: "/history", label: "ประวัติค่าใช้จ่าย" },
  { key: "debts", href: "/debts", label: "ยอดหนี้" },
  { key: "profile", href: "/profile", label: "ข้อมูลส่วนตัว" },
];

export function NavMenu({ className }: { className?: string }) {
  const pathname = usePathname();
  const { ledger, currentUserId } = useApp();
  const [open, setOpen] = useState(false);

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const debts = useMemo(
    () => billDebts(ledger, currentUserId),
    [ledger, currentUserId],
  );
  const { youOwe } = useMemo(() => debtSummary(debts), [debts]);

  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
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

  return (
    <div className={cn("inline-flex", className)}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={open ? "ปิดเมนู" : "เปิดเมนู"}
        aria-expanded={open}
        aria-haspopup="menu"
        title="เมนู"
        className="press ring-focus -ml-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-text-primary md:h-9 md:w-9"
      >
        <Menu className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            role="presentation"
            className="animate-fade-in fixed inset-0 z-[100] flex bg-slate-950/45 backdrop-blur-[2px]"
            onPointerDown={(event) => {
              if (event.target === event.currentTarget) close();
            }}
          >
            <aside
              aria-label="แถบเมนูด้านข้าง"
              className="animate-slide-right flex h-full w-[280px] max-w-[82vw] flex-col border-r border-border-subtle bg-surface-container-lowest shadow-float"
            >
              <div className="flex h-14 shrink-0 items-center gap-1.5 border-b border-border-subtle/80 px-4">
                <button
                  type="button"
                  onClick={close}
                  aria-label="ปิดเมนู"
                  className="press ring-focus -ml-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-text-primary"
                >
                  <X className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                </button>
                <div onClick={close}>
                  <Brand size="md" />
                </div>
              </div>

              <nav
                role="menu"
                aria-label="เมนูนำทาง"
                className="min-h-0 flex-1 overflow-y-auto px-4 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
              >
                <div className="space-y-1">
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
                          "press ring-focus flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-title-md transition-colors",
                          active
                            ? "bg-primary-fixed font-semibold text-primary"
                            : "font-semibold text-text-primary hover:bg-surface-container-low",
                        )}
                      >
                        <span>{item.label}</span>
                        {item.key === "debts" && debts.length > 0 && (
                          <span
                            className={cn(
                              "money tabular-nums rounded-full px-2 py-0.5 text-[11px] font-semibold",
                              youOwe > 0.004
                                ? "bg-you-owe/12 text-you-owe"
                                : "bg-owed-to-you/12 text-owed-to-you",
                            )}
                          >
                            {debts.length}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </nav>
            </aside>
          </div>,
          document.body,
        )}
    </div>
  );
}
