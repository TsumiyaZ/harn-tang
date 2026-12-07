"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "@/components/providers/app-provider";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icon";

type Key = "groups" | "debts" | "profile";

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { activeGroupId, groups } = useApp();
  const routeGroupId = pathname.match(/^\/groups\/([^/]+)/)?.[1];
  const targetGroupId = routeGroupId ?? activeGroupId;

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

  const openAddBill = () => {
    if (groups.length === 0) {
      router.push("/groups");
      return;
    }
    router.push(`/groups/${targetGroupId}/add-bill`);
  };

  return (
    <nav
      aria-label="เมนูหลัก"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-border-subtle bg-surface/95 shadow-[0_-6px_24px_rgba(15,23,42,0.07)] backdrop-blur-md md:hidden"
    >
      <div className="safe-bottom mx-auto grid h-16 max-w-lg grid-cols-4 items-center px-2">
        <NavItem
          href="/groups"
          label="กลุ่ม"
          icon="group"
          active={isActive("groups")}
        />

        <button
          type="button"
          onClick={openAddBill}
          className="press flex h-full flex-col items-center justify-center gap-0.5"
        >
          <span className="-mt-6 grid h-14 w-14 place-items-center rounded-2xl bg-brand-gradient text-on-primary shadow-[0_10px_22px_rgba(37,99,235,0.35)]">
            <Icon name="add" size={28} weight={500} />
          </span>
          <span className="text-label-sm font-medium text-on-surface-variant">
            เพิ่มบิล
          </span>
        </button>

        <NavItem
          href="/debts"
          label="ยอดหนี้"
          icon="account_balance_wallet"
          active={isActive("debts")}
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
}: {
  href: string;
  label: string;
  icon: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "press flex h-full flex-col items-center justify-center gap-0.5 rounded-xl transition-all",
        active ? "text-primary" : "text-on-surface-variant",
      )}
    >
      <span
        className={cn(
          "flex h-8 min-w-[52px] items-center justify-center rounded-xl transition-all",
          active && "bg-primary-fixed",
        )}
      >
        <Icon name={icon} size={23} filled={active} />
      </span>
      <span className={cn("text-label-sm", active && "font-bold")}>
        {label}
      </span>
    </Link>
  );
}
