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
      className="card-hover animate-fade-up group flex flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface-container-lowest"
      style={{ animationDelay: `${Math.min(index, 6) * 35}ms` }}
    >
      <div className="relative h-40 w-full overflow-hidden border-b border-border-subtle/70 bg-surface-container-low sm:h-44">
        {group.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={group.imageUrl}
            alt={`รูปกลุ่ม ${group.name}`}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid h-full w-full place-items-center">
            <span aria-hidden="true" className="text-5xl leading-none">
              {group.emoji}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3.5 p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-title-md font-semibold text-text-primary">
              {group.name}
            </h3>
            <p className="money mt-0.5 text-label-md text-text-muted">
              ยอดรวม {thb(total)}
            </p>
          </div>
          <Icon
            name="chevron_right"
            size={20}
            className="mt-0.5 shrink-0 text-outline transition-transform group-hover:translate-x-0.5 group-hover:text-text-primary"
          />
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-border-subtle/80 pt-3">
          <AvatarStack members={members} max={4} size="xs" />
          <GroupBalancePill net={net} />
        </div>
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
        "money inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-label-sm font-semibold",
        net > 0.004
          ? "bg-owed-to-you/12 text-owed-to-you"
          : net < -0.004
            ? "bg-you-owe/12 text-you-owe"
            : "bg-surface-container-low text-text-muted",
        className,
      )}
    >
      {net > 0.004 ? (
        <>
          <span className="h-1.5 w-1.5 rounded-full bg-owed-to-you" />
          รับคืน {thb(net)}
        </>
      ) : net < -0.004 ? (
        <>
          <span className="h-1.5 w-1.5 rounded-full bg-you-owe" />
          ค้างจ่าย {thb(Math.abs(net))}
        </>
      ) : (
        <>
          <Icon name="check_circle" size={14} />
          เคลียร์แล้ว
        </>
      )}
    </span>
  );
}
