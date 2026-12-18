"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";
import {
  getServerTheme,
  getTheme,
  subscribeTheme,
  toggleTheme,
} from "@/lib/theme";
import { Icon } from "./icon";

interface ThemeToggleProps {
  className?: string;
  withLabel?: boolean;
}

export function ThemeToggle({ className, withLabel = false }: ThemeToggleProps) {
  const theme = useSyncExternalStore(
    subscribeTheme,
    getTheme,
    getServerTheme,
  );
  const isDark = theme === "dark";
  const actionLabel = isDark ? "สลับเป็นโหมดสว่าง" : "สลับเป็นโหมดมืด";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={actionLabel}
      aria-pressed={isDark}
      title={actionLabel}
      className={cn(
        "press ring-focus inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-text-primary md:min-h-9",
        withLabel ? "gap-2 px-3" : "w-11 md:w-9",
        className,
      )}
    >
      <span className="relative grid h-5 w-5 place-items-center overflow-hidden">
        <Icon
          key={theme}
          name={isDark ? "light_mode" : "dark_mode"}
          size={20}
          className="animate-theme-spin"
        />
      </span>
      {withLabel && (
        <span className="text-label-md font-medium">
          {isDark ? "โหมดสว่าง" : "โหมดมืด"}
        </span>
      )}
    </button>
  );
}
