"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { useApp } from "@/components/providers/app-provider";
import { Avatar } from "@/components/ui/avatar";
import { GroupAvatar } from "@/components/ui/group-avatar";
import { Icon } from "@/components/ui/icon";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Brand } from "./brand";
import { debtSummary, pairBalances } from "@/lib/finance";

type NavKey = "groups" | "debts" | "profile";

const navItems: { key: NavKey; href: string; label: string; icon: string }[] = [
  { key: "groups", href: "/groups", label: "กลุ่มของฉัน", icon: "group" },
  {
    key: "debts",
    href: "/debts",
    label: "ยอดหนี้",
    icon: "account_balance_wallet",
  },
  { key: "profile", href: "/profile", label: "โปรไฟล์", icon: "person" },
];

export function DesktopSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const {
    activeGroupId,
    groups,
    currentUserId,
    ledger,
    profile,
    setActiveGroupId,
  } = useApp();

  const myGroups = useMemo(
    () => groups.filter((group) => group.memberIds.includes(currentUserId)),
    [groups, currentUserId],
  );

  const routeGroupId = pathname.match(/^\/groups\/([^/]+)/)?.[1];
  const targetGroupId =
    routeGroupId && myGroups.some((g) => g.id === routeGroupId)
      ? routeGroupId
      : activeGroupId || myGroups[0]?.id || "";

  const pairs = useMemo(
    () => pairBalances(ledger, currentUserId),
    [ledger, currentUserId],
  );
  const { youOwe } = useMemo(() => debtSummary(pairs), [pairs]);

  const isNavActive = (key: NavKey) => {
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

  function handleAddBill() {
    if (!targetGroupId) {
      router.push("/groups");
      return;
    }
    router.push(`/groups/${targetGroupId}/add-bill`);
  }

  return (
    <aside
      aria-label="แถบนำทางหลัก"
      className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border-subtle bg-surface-container-lowest md:flex lg:w-64"
    >
      <div className="flex h-14 items-center px-5">
        <Brand size="md" />
      </div>

      <div className="px-3.5 pb-3 pt-1">
        <button
          type="button"
          onClick={handleAddBill}
          className="press ring-focus flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#2563eb] px-3.5 text-label-lg font-semibold text-white shadow-soft transition-colors hover:bg-[#1d4ed8] dark:bg-[#3b82f6] dark:hover:bg-[#2563eb]"
        >
          <Icon name="add" size={20} weight={500} />
          <span>เพิ่มบิลใหม่</span>
        </button>
      </div>

      <nav
        aria-label="เมนูหลัก"
        className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 py-1"
      >
        <div className="space-y-0.5">
          {navItems.map((item) => {
            const active = isNavActive(item.key);
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "press ring-focus flex h-10 items-center justify-between gap-2.5 rounded-xl px-3 text-label-lg transition-colors",
                  active
                    ? "bg-primary-fixed font-semibold text-primary"
                    : "font-medium text-on-surface-variant hover:bg-surface-container-low hover:text-text-primary",
                )}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Icon name={item.icon} size={20} filled={active} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.key === "debts" && pairs.length > 0 && (
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-semibold",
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

        {myGroups.length > 0 && (
          <div className="space-y-1 border-t border-border-subtle/80 pt-4">
            <p className="px-3 text-label-sm font-semibold text-text-muted">
              กลุ่มของคุณ
            </p>
            <div className="space-y-0.5">
              {myGroups.slice(0, 6).map((group) => {
                const active = routeGroupId === group.id;
                return (
                  <Link
                    key={group.id}
                    href={`/groups/${group.id}`}
                    onClick={() => setActiveGroupId(group.id)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "press ring-focus flex h-9 items-center gap-2.5 rounded-xl px-3 text-body-md transition-colors",
                      active
                        ? "bg-surface-container-low font-semibold text-text-primary"
                        : "text-on-surface-variant hover:bg-surface-container-low/70 hover:text-text-primary",
                    )}
                  >
                    <GroupAvatar
                      emoji={group.emoji}
                      imageUrl={group.imageUrl}
                      name={group.name}
                      size="xs"
                    />
                    <span className="truncate">{group.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      <div className="mt-auto space-y-2 border-t border-border-subtle p-3">
        <ThemeToggle
          withLabel
          className="h-9 w-full justify-start px-3 text-on-surface-variant"
        />
        <Link
          href="/profile"
          className={cn(
            "press ring-focus flex items-center gap-2.5 rounded-xl p-2 transition-colors",
            pathname.startsWith("/profile")
              ? "bg-surface-container-low"
              : "hover:bg-surface-container-low/80",
          )}
        >
          <Avatar
            name={profile.name}
            tone={profile.tone}
            src={profile.avatarUrl}
            size="sm"
          />
          <div className="min-w-0 flex-1">
            <p className="truncate text-label-md font-semibold text-text-primary">
              {profile.name || "บัญชีของคุณ"}
            </p>
            <p className="truncate text-label-sm text-text-muted">
              {profile.email}
            </p>
          </div>
        </Link>
      </div>
    </aside>
  );
}

/** Legacy exports kept for backwards compatibility. */
export function DesktopNav({ active }: { active?: NavKey }) {
  void active;
  return null;
}

export function DesktopProfile({ active }: { active?: NavKey }) {
  void active;
  return null;
}
