"use client";

import { cn } from "@/lib/utils";
import { Icon } from "./icon";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  icon?: string;
}

interface SegmentedProps<T extends string> {
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
  className?: string;
  size?: "sm" | "md";
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
  size = "md",
}: SegmentedProps<T>) {
  return (
    <div
      role="tablist"
      className={cn(
        "flex items-center gap-1 rounded-xl border border-border-subtle bg-surface-container-lowest p-1",
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "press flex flex-1 items-center justify-center gap-1.5 rounded-lg font-semibold transition-all",
              size === "sm"
                ? "h-9 text-label-md"
                : "h-10 text-label-lg md:h-11",
              active
                ? "bg-primary-fixed text-primary shadow-sm"
                : "text-on-surface-variant hover:bg-surface-container-low hover:text-text-primary",
            )}
          >
            {option.icon && (
              <Icon name={option.icon} size={18} filled={active} />
            )}
            <span className="truncate">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
