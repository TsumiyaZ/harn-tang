"use client";

import type { Member } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Avatar } from "./avatar";
import { Icon } from "./icon";

export function MemberChip({
  member,
  selected,
  onClick,
  showCheck = false,
  className,
}: {
  member: Member;
  selected: boolean;
  onClick: () => void;
  showCheck?: boolean;
  className?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cn(
        "press flex h-9 items-center gap-1.5 rounded-xl border px-2.5 text-label-md font-semibold transition-all",
        selected
          ? "border-primary-container bg-primary-fixed text-primary"
          : "border-border-subtle bg-surface-container-lowest text-on-surface-variant hover:bg-surface-card",
        className,
      )}
    >
      <Avatar member={member} size="xs" tone={selected ? "blue" : "slate"} />
      <span className="truncate">{member.name}</span>
      {showCheck && selected && (
        <Icon name="check_circle" size={15} filled />
      )}
    </button>
  );
}
