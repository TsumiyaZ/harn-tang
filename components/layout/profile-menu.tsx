"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { LogOut, User } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { LogoutConfirmModal } from "./logout-confirm-modal";

export function ProfileMenu({ className }: { className?: string }) {
  const { profile, paymentProfile } = useApp();
  const [open, setOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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

  function requestLogout() {
    close();
    setLogoutOpen(true);
  }

  const displayName = profile.name || "บัญชีของคุณ";
  const paymentHint = paymentProfile.promptPay
    ? `พร้อมเพย์ ${paymentProfile.promptPay}`
    : paymentProfile.accountNumber
      ? paymentProfile.accountNumber
      : null;

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="โปรไฟล์ของฉัน"
        aria-expanded={open}
        aria-haspopup="menu"
        title={displayName}
        className={cn(
          "press ring-focus inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-colors md:h-9 md:w-9",
        )}
      >
        <Avatar
          name={displayName}
          tone={profile.tone}
          src={profile.avatarUrl}
          size="sm"
          className={cn(
            "ring-2 transition-shadow",
            open
              ? "ring-primary/50"
              : "ring-border-subtle hover:ring-primary/35",
          )}
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="เมนูโปรไฟล์"
          className="animate-scale-in absolute right-0 top-full z-50 mt-2 w-64 origin-top-right overflow-hidden rounded-2xl border border-border-subtle bg-surface-container-lowest shadow-float"
        >
          <div className="flex items-center gap-3 border-b border-border-subtle/80 px-4 py-3.5">
            <Avatar
              name={displayName}
              tone={profile.tone}
              src={profile.avatarUrl}
              size="md"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-label-lg font-semibold text-text-primary">
                {displayName}
              </p>
              {profile.email && (
                <p className="truncate text-label-sm text-text-muted">
                  {profile.email}
                </p>
              )}
              {paymentHint && (
                <p className="money mt-0.5 truncate text-[11px] font-medium text-primary">
                  {paymentHint}
                </p>
              )}
            </div>
          </div>

          <div className="p-1.5">
            <Link
              href="/profile"
              role="menuitem"
              onClick={close}
              className="press ring-focus flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-body-md font-medium text-text-primary transition-colors hover:bg-surface-container-low"
            >
              <User
                className="h-4 w-4 shrink-0 text-on-surface-variant"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>ข้อมูลส่วนตัว</span>
            </Link>

            <button
              type="button"
              role="menuitem"
              onClick={requestLogout}
              className="press ring-focus flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-body-md font-medium text-text-primary transition-colors hover:bg-you-owe/10 hover:text-you-owe"
            >
              <LogOut
                className="h-4 w-4 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>ออกจากระบบ</span>
            </button>
          </div>
        </div>
      )}

      <LogoutConfirmModal
        open={logoutOpen}
        onClose={() => setLogoutOpen(false)}
      />
    </div>
  );
}
