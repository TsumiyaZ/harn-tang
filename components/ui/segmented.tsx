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
        "flex items-center gap-1 rounded-xl bg-surface-container-low p-1",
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
              "press ring-focus flex flex-1 items-center justify-center gap-1.5 rounded-[10px] px-2 font-semibold transition-all",
              size === "sm"
                ? "min-h-10 text-label-md md:min-h-9"
                : "min-h-11 text-label-md sm:text-label-lg md:min-h-10",
              active
                ? "bg-surface-container-lowest text-text-primary shadow-soft"
                : "text-text-muted hover:text-text-primary",
            )}
          >
            {option.icon && (
              <Icon
                name={option.icon}
                size={17}
                filled={active}
                className={active ? "text-primary" : undefined}
              />
            )}
            <span className="truncate">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
