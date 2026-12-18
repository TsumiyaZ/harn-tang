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
  const activeIndex = Math.max(
    0,
    options.findIndex((option) => option.value === value),
  );
  const count = Math.max(1, options.length);

  return (
    <div
      role="tablist"
      className={cn(
        "relative grid rounded-xl bg-surface-container-low p-1",
        className,
      )}
      style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 1fr))` }}
    >
      {/* Smooth sliding active thumb */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1 left-1 top-1 rounded-[10px] bg-surface-container-lowest shadow-soft transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{
          width: `calc((100% - 0.5rem) / ${count})`,
          transform: `translateX(${activeIndex * 100}%)`,
        }}
      />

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
              "press ring-focus relative z-10 flex items-center justify-center gap-1.5 rounded-[10px] px-2 font-semibold transition-colors duration-150",
              size === "sm"
                ? "min-h-10 text-label-md md:min-h-9"
                : "min-h-11 text-label-md sm:text-label-lg md:min-h-10",
              active
                ? "text-text-primary"
                : "text-text-muted hover:text-text-primary",
            )}
          >
            {option.icon && (
              <Icon
                name={option.icon}
                size={17}
                filled={active}
                className={cn(
                  "transition-transform duration-200",
                  active && "scale-105 text-primary",
                )}
              />
            )}
            <span className="truncate">{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
