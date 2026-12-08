"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icon";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Brand } from "./brand";
import { DesktopNav, DesktopProfile } from "./desktop-nav";

interface AppHeaderProps {
  variant?: "brand" | "back";
  title?: string;
  subtitle?: string;
  backHref?: string;
  active?: "groups" | "debts" | "profile";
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
  active,
  showDesktopNav = false,
  showNotifications = false,
  actions,
  className,
}: AppHeaderProps) {
  const router = useRouter();

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full bg-surface/92 shadow-[0_2px_16px_rgba(15,23,42,0.05)] backdrop-blur-md",
        className,
      )}
    >
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-2 px-4">
        <div className="flex min-w-0 items-center gap-2">
          {variant === "brand" ? (
            <Brand />
          ) : (
            <>
              {backHref ? (
                <Link
                  href={backHref}
                  aria-label="ย้อนกลับ"
                  className="press -ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary"
                >
                  <Icon name="arrow_back" size={22} />
                </Link>
              ) : (
                <button
                  type="button"
                  aria-label="ย้อนกลับ"
                  onClick={() => router.back()}
                  className="press -ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary"
                >
                  <Icon name="arrow_back" size={22} />
                </button>
              )}
              <div className="min-w-0">
                <h1 className="truncate text-headline-sm font-bold tracking-tight text-text-primary">
                  {title}
                </h1>
                {subtitle && (
                  <p className="truncate text-label-md text-text-muted">{subtitle}</p>
                )}
              </div>
            </>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {showDesktopNav && <DesktopNav active={active} />}

          {actions}

          <ThemeToggle />

          {showNotifications && (
            <button
              type="button"
              aria-label="การแจ้งเตือน"
              className="press relative flex h-11 w-11 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-primary"
            >
              <Icon name="notifications" size={22} />
              <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-you-owe ring-2 ring-surface" />
            </button>
          )}

          {showDesktopNav && (
            <>
              <span
                aria-hidden="true"
                className="mx-1 hidden h-6 w-px shrink-0 bg-border-subtle md:block"
              />
              <DesktopProfile active={active} />
            </>
          )}
        </div>
      </div>
    </header>
  );
}
