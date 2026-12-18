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
        "press ring-focus inline-flex min-h-11 items-center gap-2 rounded-full border px-3 text-label-md font-medium transition-all duration-150 md:min-h-9 md:px-2.5",
        selected
          ? "border-primary/45 bg-primary-fixed text-primary shadow-xs"
          : "border-border-subtle bg-surface-container-lowest text-on-surface-variant hover:border-outline-variant hover:text-text-primary",
        className,
      )}
    >
      <Avatar
        member={member}
        size="xs"
        tone={selected ? "teal" : "slate"}
        className={cn(
          "transition-transform duration-150",
          selected && "scale-105",
        )}
      />
      <span className="max-w-[120px] truncate">{member.name}</span>
      {showCheck && selected && (
        <Icon name="check_circle" size={15} filled className="animate-pop" />
      )}
    </button>
  );
}
