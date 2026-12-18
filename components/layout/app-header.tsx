"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { Brand } from "./brand";
import { NavMenu } from "./nav-menu";
import { NotificationBell } from "./notification-bell";
import { ProfileMenu } from "./profile-menu";

interface AppHeaderProps {
  variant?: "brand" | "back";
  title?: string;
  subtitle?: string;
  backHref?: string;
  showBackButton?: boolean | "desktop";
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
  showBackButton = false,
  showNotifications = true,
  actions,
  className,
}: AppHeaderProps) {
  if (variant === "brand") {
    return (
      <header
        className={cn(
          "sticky top-0 z-40 w-full border-b border-border-subtle/80 bg-surface/90 backdrop-blur-md",
          className,
        )}
      >
        <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-2 px-4 md:justify-end md:px-8">
          <div className="flex min-w-0 items-center gap-1.5 md:hidden">
            <NavMenu />
            <Brand size="md" />
          </div>
          <div className="flex shrink-0 items-center gap-0.5 md:gap-1.5">
            {actions}
            {showNotifications && <NotificationBell />}
            <ThemeToggle />
            <ProfileMenu />
          </div>
        </div>
      </header>
    );
  }

  const clickableSubtitle = Boolean(
    subtitle &&
      backHref &&
      (backHref.startsWith("/groups/") || backHref.startsWith("/bills/")),
  );

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b border-border-subtle/80 bg-surface/90 backdrop-blur-md",
        className,
      )}
    >
      <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-3 px-4 md:px-8">
        <div className="flex min-w-0 items-center gap-1.5">
          {showBackButton === true && backHref ? (
            <Link
              href={backHref}
              aria-label="ย้อนกลับ"
              title="ย้อนกลับ"
              className="group press ring-focus -ml-1.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-text-primary"
            >
              <ArrowLeft
                className="h-5 w-5 transition-transform duration-150 group-hover:-translate-x-0.5"
                strokeWidth={2}
                aria-hidden="true"
              />
            </Link>
          ) : (
            <>
              <div className="flex shrink-0 md:hidden">
                <NavMenu />
              </div>
              {showBackButton === "desktop" && backHref && (
                <Link
                  href={backHref}
                  aria-label="ย้อนกลับ"
                  title="ย้อนกลับ"
                  className="group press ring-focus -ml-1.5 hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-text-primary md:inline-flex"
                >
                  <ArrowLeft
                    className="h-5 w-5 transition-transform duration-150 group-hover:-translate-x-0.5"
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </Link>
              )}
            </>
          )}
          <div className="min-w-0">
            <h1 className="truncate text-headline-sm font-semibold tracking-tight text-text-primary">
              {title}
            </h1>
            {subtitle &&
              (clickableSubtitle && backHref ? (
                <Link
                  href={backHref}
                  className="block truncate text-label-sm text-text-muted transition-colors hover:text-primary"
                >
                  {subtitle}
                </Link>
              ) : (
                <p className="truncate text-label-sm text-text-muted">
                  {subtitle}
                </p>
              ))}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-0.5 md:gap-1.5">
          {actions}
          {showNotifications && <NotificationBell />}
          <ThemeToggle />
          <ProfileMenu />
        </div>
      </div>
    </header>
  );
}
