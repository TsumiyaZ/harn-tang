"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { useApp } from "@/components/providers/app-provider";
import { Icon } from "@/components/ui/icon";

type NavKey = "groups" | "debts" | "profile";

const items: { key: NavKey; href: string; label: string; icon: string }[] = [
  { key: "groups", href: "/groups", label: "กลุ่ม", icon: "group" },
  { key: "debts", href: "/debts", label: "ยอดหนี้", icon: "account_balance_wallet" },
  { key: "profile", href: "/profile", label: "โปรไฟล์", icon: "person" },
];

export function DesktopNav({ active }: { active?: NavKey }) {
  const { activeGroupId } = useApp();

  return (
    <nav aria-label="เมนูหลัก" className="hidden items-center gap-1 md:flex">
      {items.map((item) => (
        <Link
          key={item.key}
          href={item.href}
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
        href={`/groups/${activeGroupId}/add-bill`}
        className="ml-1 flex items-center gap-1.5 rounded-xl px-3 py-2 text-label-lg font-semibold text-on-surface-variant transition-all hover:bg-surface-container-low hover:text-primary"
      >
        <Icon name="add_circle" size={20} />
        <span>เพิ่มบิล</span>
      </Link>
    </nav>
  );
}
