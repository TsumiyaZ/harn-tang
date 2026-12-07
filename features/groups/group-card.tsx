"use client";

import Link from "next/link";
import type { Group, Member } from "@/lib/types";
import { AvatarStack } from "@/components/ui/avatar";
import { Icon } from "@/components/ui/icon";
import { cn, thb } from "@/lib/utils";

export function GroupCard({
  group,
  members,
  total,
  net,
  index = 0,
  onOpen,
}: {
  group: Group;
  members: Member[];
  total: number;
  net: number;
  index?: number;
  onOpen?: () => void;
}) {
  return (
    <Link
      href={`/groups/${group.id}`}
      onClick={onOpen}
      className="card-hover animate-fade-up group flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-surface-card p-4"
      style={{ animationDelay: `${Math.min(index, 6) * 45}ms` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-surface-container-low text-xl">
            {group.emoji}
          </span>
          <div className="min-w-0 space-y-0.5">
            <h2 className="truncate text-title-md font-semibold text-text-primary">
              {group.name}
            </h2>
            <p className="money text-body-md text-on-surface-variant">
              ยอดรวม {thb(total)}
            </p>
          </div>
        </div>
        <Icon
          name="chevron_right"
          size={20}
          className="mt-1 shrink-0 text-on-surface-variant transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
        />
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-3">
        <AvatarStack members={members} max={4} size="sm" />

        {net > 0.004 ? (
          <span className="inline-flex items-center gap-1 rounded-lg bg-owed-to-you/10 px-2.5 py-1 text-label-md font-semibold text-owed-to-you">
            <span className="h-1.5 w-1.5 rounded-full bg-owed-to-you" />
            เพื่อนติดคุณ {thb(net)}
          </span>
        ) : net < -0.004 ? (
          <span className="inline-flex items-center gap-1 rounded-lg bg-you-owe/10 px-2.5 py-1 text-label-md font-semibold text-you-owe">
            <span className="h-1.5 w-1.5 rounded-full bg-you-owe" />
            คุณติดเพื่อน {thb(Math.abs(net))}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-lg bg-secondary-container/70 px-2.5 py-1 text-label-md font-medium text-on-surface-variant">
            <Icon name="check_circle" size={14} />
            เคลียร์แล้ว
          </span>
        )}
      </div>
    </Link>
  );
}

export function GroupBalancePill({
  net,
  className,
}: {
  net: number;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-label-md font-semibold",
        net > 0.004
          ? "bg-owed-to-you/10 text-owed-to-you"
          : net < -0.004
            ? "bg-you-owe/10 text-you-owe"
            : "bg-secondary-container/70 text-on-surface-variant",
        className,
      )}
    >
      {net > 0.004
        ? `เพื่อนติดคุณ ${thb(net)}`
        : net < -0.004
          ? `คุณติดเพื่อน ${thb(Math.abs(net))}`
          : "เคลียร์แล้ว"}
    </span>
  );
}
