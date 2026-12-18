"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icon";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Brand } from "./brand";
import { NavMenu } from "./nav-menu";
import { NotificationBell } from "./notification-bell";

interface AppHeaderProps {
  variant?: "brand" | "back";
  title?: string;
  subtitle?: string;
  backHref?: string;
  active?: "groups" | "history" | "debts" | "profile";
  showDesktopNav?: boolean;
  showNotifications?: boolean;
  actions?: ReactNode;
  className?: string;
}

export function AppHeader({
  variant = "back",
  title,
  subtitle,
  backHref,
  showNotifications = true,
  actions,
  className,
}: AppHeaderProps) {
  const router = useRouter();

  if (variant === "brand") {
    return (
      <header
        className={cn(
          "sticky top-0 z-40 w-full border-b border-border-subtle/80 bg-surface/90 backdrop-blur-md",
          className,
        )}
      >
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-2 px-4 md:justify-end md:px-8">
          <div className="md:hidden">
            <Brand size="md" />
          </div>
          <div className="flex shrink-0 items-center gap-0.5 md:gap-1.5">
            {actions}
            {showNotifications && <NotificationBell />}
            <ThemeToggle />
            <NavMenu className="md:hidden" />
          </div>
        </div>
      </header>
    );
  }

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b border-border-subtle/80 bg-surface/90 backdrop-blur-md",
        className,
      )}
    >
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-3 px-4 md:px-8">
        <div className="flex min-w-0 items-center gap-2">
          {backHref ? (
            <Link
              href={backHref}
              aria-label="ย้อนกลับ"
              className="press ring-focus -ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-text-primary md:h-9 md:w-9"
            >
              <Icon name="arrow_back" size={20} />
            </Link>
          ) : (
            <button
              type="button"
              aria-label="ย้อนกลับ"
              onClick={() => router.back()}
              className="press ring-focus -ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-text-primary md:h-9 md:w-9"
            >
              <Icon name="arrow_back" size={20} />
            </button>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-headline-sm font-semibold tracking-tight text-text-primary">
              {title}
            </h1>
            {subtitle && (
              <p className="truncate text-label-sm text-text-muted">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5 md:gap-1.5">
          {actions}
          {showNotifications && <NotificationBell />}
          <ThemeToggle />
          <NavMenu className="md:hidden" />
        </div>
      </div>
    </header>
  );
}
