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
import { LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { billDebts, debtSummary } from "@/lib/finance";
import {
  getServerTheme,
  getTheme,
  subscribeTheme,
  toggleTheme,
} from "@/lib/theme";
import { cn } from "@/lib/utils";
import { Brand } from "./brand";
import { LogoutConfirmModal } from "./logout-confirm-modal";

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
  const [logoutOpen, setLogoutOpen] = useState(false);

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const theme = useSyncExternalStore(
    subscribeTheme,
    getTheme,
    getServerTheme,
  );
  const isDark = theme === "dark";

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

  function requestLogout() {
    close();
    setLogoutOpen(true);
  }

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
                className="flex min-h-0 flex-1 flex-col justify-between overflow-y-auto"
              >
                <div className="space-y-1 px-4 py-5">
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

                <div className="mt-auto flex items-center justify-between gap-3 border-t border-border-subtle/80 px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label={
                      isDark ? "สลับเป็นโหมดสว่าง" : "สลับเป็นโหมดมืด"
                    }
                    aria-pressed={isDark}
                    title={isDark ? "โหมดสว่าง" : "โหมดมืด"}
                    className="press ring-focus inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-text-primary text-surface shadow-soft transition-opacity hover:opacity-90"
                  >
                    {isDark ? (
                      <Sun
                        className="h-[18px] w-[18px]"
                        strokeWidth={1.9}
                        aria-hidden="true"
                      />
                    ) : (
                      <Moon
                        className="h-[18px] w-[18px]"
                        strokeWidth={1.9}
                        aria-hidden="true"
                      />
                    )}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={requestLogout}
                    className="press ring-focus inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-label-lg font-medium text-on-surface-variant transition-colors hover:bg-you-owe/10 hover:text-you-owe"
                  >
                    <LogOut
                      className="h-4 w-4 shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>ออกจากระบบ</span>
                  </button>
                </div>
              </nav>
            </aside>
          </div>,
          document.body,
        )}

      <LogoutConfirmModal
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
      />
    </div>
  );
}
