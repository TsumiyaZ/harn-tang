"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { useApp } from "@/components/providers/app-provider";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icon";
import { debtSummary, pairBalances } from "@/lib/finance";

type Key = "groups" | "debts" | "profile";

export function BottomNav() {
  const pathname = usePathname();
  const { ledger, currentUserId } = useApp();

  const pairs = useMemo(
    () => pairBalances(ledger, currentUserId),
    [ledger, currentUserId],
  );
  const { youOwe } = useMemo(() => debtSummary(pairs), [pairs]);

  const isActive = (key: Key) => {
    if (key === "groups") {
      return (
        pathname === "/groups" ||
        pathname.startsWith("/groups/") ||
        pathname.startsWith("/bills/")
      );
    }
    if (key === "debts") return pathname.startsWith("/debts");
    return pathname.startsWith("/profile");
  };

  return (
    <nav
      aria-label="เมนูหลัก"
      className="safe-bottom fixed inset-x-0 bottom-0 z-50 border-t border-border-subtle bg-surface-container-lowest/95 backdrop-blur-md md:hidden"
    >
      <div className="mx-auto grid h-16 max-w-md grid-cols-3 items-center px-3">
        <NavItem
          href="/groups"
          label="กลุ่ม"
          icon="group"
          active={isActive("groups")}
        />
        <NavItem
          href="/debts"
          label="ยอดหนี้"
          icon="account_balance_wallet"
          active={isActive("debts")}
          badgeTone={
            pairs.length > 0
              ? youOwe > 0.004
                ? "owe"
                : "owed"
              : undefined
          }
        />
        <NavItem
          href="/profile"
          label="โปรไฟล์"
          icon="person"
          active={isActive("profile")}
        />
      </div>
    </nav>
  );
}

function NavItem({
  href,
  label,
  icon,
  active,
  badgeTone,
}: {
  href: string;
  label: string;
  icon: string;
  active: boolean;
  badgeTone?: "owe" | "owed";
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "press ring-focus flex min-h-12 flex-col items-center justify-center gap-0.5 rounded-xl transition-colors",
        active ? "text-primary" : "text-text-muted hover:text-text-primary",
      )}
    >
      <span
        className={cn(
          "relative flex h-7 w-12 items-center justify-center rounded-full transition-colors",
          active && "bg-primary-fixed",
        )}
      >
        <Icon name={icon} size={22} filled={active} />
        {badgeTone && (
          <span
            aria-hidden="true"
            className={cn(
              "absolute right-2.5 top-1 h-2 w-2 rounded-full ring-2 ring-surface-container-lowest",
              badgeTone === "owe" ? "bg-you-owe" : "bg-owed-to-you",
            )}
          />
        )}
      </span>
      <span
        className={cn(
          "text-[11px] leading-tight",
          active ? "font-semibold" : "font-medium",
        )}
      >
        {label}
      </span>
    </Link>
  );
}
