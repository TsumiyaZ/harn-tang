"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { useApp } from "@/components/providers/app-provider";
import { Avatar } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";

type NavKey = "groups" | "debts" | "profile";

const items: { key: NavKey; href: string; label: string; icon: string }[] = [
  { key: "groups", href: "/groups", label: "กลุ่ม", icon: "group" },
  { key: "debts", href: "/debts", label: "ยอดหนี้", icon: "account_balance_wallet" },
];

export function DesktopNav({ active }: { active?: NavKey }) {
  const { activeGroupId } = useApp();
  const addBillHref = activeGroupId
    ? `/groups/${activeGroupId}/add-bill`
    : "/groups";

  return (
    <nav aria-label="เมนูหลัก" className="hidden items-center gap-1 md:flex">
      {items.map((item) => (
        <Link
          key={item.key}
          href={item.href}
          aria-current={active === item.key ? "page" : undefined}
          className={cn(
            "flex items-center gap-1.5 rounded-xl px-3 py-2 text-label-lg font-semibold transition-all",
            active === item.key
              ? "bg-primary-fixed text-primary"
              : "text-on-surface-variant hover:bg-surface-container-low hover:text-primary",
          )}
        >
          <Icon
            name={item.icon}
            size={20}
            filled={active === item.key}
          />
          <span>{item.label}</span>
        </Link>
      ))}
      <Link
        href={addBillHref}
        className="ml-1 flex items-center gap-1.5 rounded-xl bg-brand-gradient px-3 py-2 text-label-lg font-semibold text-on-primary shadow-sm transition-opacity hover:opacity-90"
      >
        <Icon name="add_circle" size={20} />
        <span>เพิ่มบิล</span>
      </Link>
    </nav>
  );
}

/** Right-most header slot: the signed-in Google profile. */
export function DesktopProfile({ active }: { active?: NavKey }) {
  const { profile } = useApp();
  const isActive = active === "profile";

  return (
    <Link
      href="/profile"
      aria-label="โปรไฟล์"
      aria-current={isActive ? "page" : undefined}
      title={profile.name ? `โปรไฟล์ · ${profile.name}` : "โปรไฟล์"}
      className={cn(
        "press ml-1 hidden h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full py-1 pl-1 pr-1 transition-all md:flex lg:justify-start lg:pr-3",
        isActive
          ? "bg-primary-fixed ring-1 ring-primary/20"
          : "hover:bg-surface-container-low",
      )}
    >
      <Avatar
        name={profile.name}
        tone={profile.tone}
        src={profile.avatarUrl}
        size="sm"
        ring
      />
      <span
        className={cn(
          "hidden text-label-lg font-semibold lg:inline",
          isActive ? "text-primary" : "text-on-surface-variant",
        )}
      >
        โปรไฟล์
      </span>
    </Link>
  );
}
