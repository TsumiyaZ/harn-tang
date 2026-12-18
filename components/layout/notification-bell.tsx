"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCircle2, ReceiptText } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import type { AppNotification } from "@/lib/types";
import { cn, relativeDate, thb } from "@/lib/utils";

function NotificationRow({
  notification,
  onSelect,
}: {
  notification: AppNotification;
  onSelect: (notification: AppNotification) => void;
}) {
  const { memberById, groupById, billById } = useApp();

  const actor = memberById(notification.actorId);
  const group = groupById(notification.groupId);
  const bill = notification.expenseId
    ? billById(notification.expenseId)
    : undefined;

  const actorName = actor?.name;
  const groupName = group?.name;
  const billTitle = notification.title || bill?.title;

  const isSettle = notification.type === "settle_up";

  return (
    <button
      type="button"
      onClick={() => onSelect(notification)}
      className={cn(
        "flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40",
        notification.isRead
          ? "bg-transparent hover:bg-surface-container-low/70"
          : "bg-teal-50/60 hover:bg-teal-50/90 dark:bg-teal-500/[0.10] dark:hover:bg-teal-500/[0.16]",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
          isSettle
            ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
            : "bg-teal-50 text-teal-600 dark:bg-teal-500/15 dark:text-teal-400",
        )}
      >
        {isSettle ? (
          <CheckCircle2 className="h-4 w-4" strokeWidth={1.8} />
        ) : (
          <ReceiptText className="h-4 w-4" strokeWidth={1.8} />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-label-md leading-snug text-on-surface-variant">
          {isSettle ? (
            actorName ? (
              <>
                <span className="font-semibold text-text-primary">
                  {actorName}
                </span>
                {" เคลียร์ยอดหนี้"}
                {groupName && (
                  <>
                    {" ในกลุ่ม "}
                    <span className="font-semibold text-text-primary">
                      {groupName}
                    </span>
                  </>
                )}
              </>
            ) : (
              notification.message
            )
          ) : actorName && billTitle && groupName ? (
            <>
              <span className="font-semibold text-text-primary">
                {actorName}
              </span>
              {" เพิ่มบิล "}
              <span className="font-semibold text-text-primary">
                {billTitle}
              </span>
              {" ในกลุ่ม "}
              <span className="font-semibold text-text-primary">
                {groupName}
              </span>
            </>
          ) : (
            notification.message
          )}
          {notification.amount !== undefined && notification.amount > 0.004 && (
            <>
              {isSettle ? " · " : " · ส่วนของคุณ "}
              <span className="money tabular-nums font-medium text-text-primary">
                {thb(notification.amount)}
              </span>
            </>
          )}
        </p>
        <p className="mt-0.5 text-[11px] text-text-muted">
          {relativeDate(notification.createdAt)}
        </p>
      </div>

      {!notification.isRead && (
        <span
          aria-label="ยังไม่ได้อ่าน"
          className="mt-2 h-2 w-2 shrink-0 rounded-full bg-teal-600 dark:bg-teal-400"
        />
      )}
    </button>
  );
}

function NotificationListContent({
  onSelect,
}: {
  onSelect: (notification: AppNotification) => void;
}) {
  const { notifications } = useApp();

  if (notifications.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-5 py-9 text-center">
        <Bell
          className="h-7 w-7 text-text-muted/45"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <p className="mt-2.5 text-label-md text-text-muted">
          ยังไม่มีการแจ้งเตือนใหม่
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto divide-y divide-border-subtle/80">
      {notifications.map((notification) => (
        <NotificationRow
          key={notification.id}
          notification={notification}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

export function NotificationBell({ className }: { className?: string }) {
  const router = useRouter();
  const { unreadCount, markAsRead, markAllAsRead } = useApp();
  const [open, setOpen] = useState(false);
  const [, setTimeTick] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => setOpen(false), []);

  // Refresh relative timestamps once per minute while the panel is open.
  useEffect(() => {
    if (!open) return;
    const interval = window.setInterval(() => {
      setTimeTick((tick) => tick + 1);
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [open]);

  // Close on Escape key or outside click.
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }

    function handlePointerDown(event: PointerEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        close();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [open, close]);

  const handleSelect = useCallback(
    (notification: AppNotification) => {
      void markAsRead(notification.id);
      close();

      if (notification.expenseId) {
        router.push(`/bills/${notification.expenseId}`);
      } else if (notification.type === "settle_up") {
        router.push("/debts");
      } else {
        router.push(`/groups/${notification.groupId}`);
      }
    },
    [markAsRead, close, router],
  );

  const badgeLabel = unreadCount > 9 ? "9+" : String(unreadCount);

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={
          unreadCount > 0
            ? `การแจ้งเตือน (ยังไม่ได้อ่าน ${unreadCount} รายการ)`
            : "การแจ้งเตือน"
        }
        aria-expanded={open}
        aria-haspopup="dialog"
        title="การแจ้งเตือน"
        className={cn(
          "press ring-focus group relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-all md:h-9 md:w-9",
          open
            ? "bg-primary-fixed text-primary ring-2 ring-primary/40"
            : "text-on-surface-variant hover:bg-surface-container-low hover:text-text-primary",
        )}
      >
        <Bell
          className="h-5 w-5 transition-transform duration-200 group-hover:rotate-12"
          strokeWidth={open ? 2 : 1.75}
          fill={open ? "currentColor" : "none"}
          fillOpacity={open ? 0.2 : 0}
          aria-hidden="true"
        />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="money tabular-nums absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-surface md:right-0.5 md:top-0.5"
          >
            {badgeLabel}
          </span>
        )}
      </button>

      {open && (
        <section
          role="dialog"
          aria-label="การแจ้งเตือน"
          className="animate-scale-in fixed right-3 top-16 z-50 flex max-h-[min(60dvh,380px)] w-[min(calc(100vw-2rem),18.5rem)] origin-top-right flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface-container-lowest shadow-float md:absolute md:right-0 md:top-full md:mt-2 md:max-h-[420px] md:w-80"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border-subtle/80 px-3.5 py-2.5">
            <h2 className="text-label-lg font-semibold text-text-primary">
              การแจ้งเตือน
            </h2>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markAllAsRead()}
                className="ring-focus rounded-md px-1.5 py-0.5 text-label-sm font-semibold text-primary transition-colors hover:text-primary/80"
              >
                อ่านทั้งหมดแล้ว
              </button>
            )}
          </div>
          <NotificationListContent onSelect={handleSelect} />
        </section>
      )}
    </div>
  );
}
