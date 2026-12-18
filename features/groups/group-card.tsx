"use client";

import Link from "next/link";
import type { Group, Member } from "@/lib/types";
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
      className="press ring-focus animate-fade-up group flex flex-col gap-2 rounded-2xl text-left transition-transform duration-200 hover:-translate-y-0.5"
      style={{ animationDelay: `${Math.min(index, 6) * 30}ms` }}
    >
      <div
        className={cn(
          "relative aspect-[5/4] w-full overflow-hidden rounded-2xl transition-all",
          group.imageUrl
            ? "bg-surface-container-low ring-1 ring-inset ring-black/6 dark:ring-white/10"
            : "border border-border-subtle bg-surface-container-lowest group-hover:border-outline-variant",
        )}
      >
        {group.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={group.imageUrl}
            alt={`รูปกลุ่ม ${group.name}`}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
          />
        ) : (
          <div className="grid h-full w-full place-items-center bg-primary-fixed/55 dark:bg-surface-container-low/80">
            <span
              aria-hidden="true"
              className="text-4xl leading-none transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-rotate-3 group-hover:scale-110 sm:text-5xl"
            >
              {group.emoji}
            </span>
          </div>
        )}

        {Math.abs(net) > 0.004 && (
          <span
            className={cn(
              "money absolute bottom-2 right-2 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shadow-sm backdrop-blur-md",
              net > 0.004
                ? "bg-emerald-600/90 text-white"
                : "bg-red-600/90 text-white",
            )}
          >
            {net > 0.004 ? `+${thb(net)}` : `-${thb(Math.abs(net))}`}
          </span>
        )}
      </div>

      <div className="min-w-0 px-0.5">
        <h3 className="line-clamp-2 text-title-md font-semibold leading-snug text-text-primary transition-colors group-hover:text-primary">
          {group.name}
        </h3>
        <p className="money mt-0.5 truncate text-label-sm text-text-muted">
          {thb(total)} · {members.length} คน
        </p>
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
