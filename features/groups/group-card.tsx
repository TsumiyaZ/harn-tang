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
      className="card-hover animate-fade-up group flex flex-row items-stretch gap-3.5 overflow-hidden rounded-2xl border border-border-subtle bg-surface-container-lowest p-3 sm:flex-col sm:gap-0 sm:p-0"
      style={{ animationDelay: `${Math.min(index, 6) * 35}ms` }}
    >
      <div
        className={cn(
          "relative h-20 w-20 shrink-0 self-center overflow-hidden rounded-xl bg-surface-container-low sm:h-36 sm:w-full sm:self-auto sm:rounded-none sm:border-b sm:border-border-subtle/70",
          group.imageUrl && "border border-border-subtle sm:border-x-0 sm:border-t-0",
        )}
      >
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
            <span
              aria-hidden="true"
              className="text-3xl leading-none sm:text-5xl"
            >
              {group.emoji}
            </span>
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2.5 sm:gap-3.5 sm:p-4">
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

        <div className="flex items-center justify-between gap-2 sm:border-t sm:border-border-subtle/80 sm:pt-3">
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
