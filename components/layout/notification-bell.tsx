"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type TouchEvent,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Bell, CheckCircle2, ReceiptText } from "lucide-react";
import { useApp } from "@/components/providers/app-provider";
import type { AppNotification } from "@/lib/types";
import { cn, relativeDate, thb } from "@/lib/utils";

const emptySubscribe = () => () => {};

function subscribeDesktopQuery(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(min-width: 768px)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getIsDesktop() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(min-width: 768px)").matches;
}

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
        "flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/40",
        notification.isRead
          ? "bg-transparent hover:bg-surface-container-low/70"
          : "bg-blue-50/40 hover:bg-blue-50/75 dark:bg-blue-500/[0.08] dark:hover:bg-blue-500/[0.14]",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full",
          isSettle
            ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400"
            : "bg-blue-50 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400",
        )}
      >
        {isSettle ? (
          <CheckCircle2 className="h-[18px] w-[18px]" strokeWidth={1.75} />
        ) : (
          <ReceiptText className="h-[18px] w-[18px]" strokeWidth={1.75} />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-body-md leading-snug text-on-surface-variant">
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
        <p className="mt-1 text-label-sm text-text-muted">
          {relativeDate(notification.createdAt)}
        </p>
      </div>

      {!notification.isRead && (
        <span
          aria-label="ยังไม่ได้อ่าน"
          className="mt-2 h-2 w-2 shrink-0 rounded-full bg-blue-600 dark:bg-blue-400"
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
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-14 text-center">
        <Bell
          className="h-9 w-9 text-text-muted/45"
          strokeWidth={1.5}
          aria-hidden="true"
        />
        <p className="mt-3 text-body-md text-text-muted">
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
  const [dragOffset, setDragOffset] = useState(0);
  const [, setTimeTick] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const touchStartYRef = useRef<number | null>(null);

  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const isDesktop = useSyncExternalStore(
    subscribeDesktopQuery,
    getIsDesktop,
    () => false,
  );

  const close = useCallback(() => {
    setOpen(false);
    setDragOffset(0);
  }, []);

  // Refresh relative timestamps once per minute while the panel is open.
  useEffect(() => {
    if (!open) return;
    const interval = window.setInterval(() => {
      setTimeTick((tick) => tick + 1);
    }, 60_000);
    return () => window.clearInterval(interval);
  }, [open]);

  // Close on Escape key; close on outside click on desktop.
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }

    function handlePointerDown(event: PointerEvent) {
      if (!isDesktop) return;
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
  }, [open, isDesktop, close]);

  // Lock background page scroll while mobile bottom sheet is open.
  useEffect(() => {
    if (!open || isDesktop) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open, isDesktop]);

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

  const handleSheetTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    touchStartYRef.current = event.touches[0]?.clientY ?? null;
    setDragOffset(0);
  };

  const handleSheetTouchMove = (event: TouchEvent<HTMLDivElement>) => {
    if (touchStartYRef.current === null) return;
    const currentY = event.touches[0]?.clientY ?? touchStartYRef.current;
    const delta = Math.max(0, currentY - touchStartYRef.current);
    setDragOffset(delta);
  };

  const handleSheetTouchEnd = () => {
    if (dragOffset > 72) {
      close();
    } else {
      setDragOffset(0);
    }
    touchStartYRef.current = null;
  };

  const badgeLabel = unreadCount > 9 ? "9+" : String(unreadCount);

  const panelHeader = (
    <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border-subtle/80 px-4 py-3">
      <h2 className="text-title-md font-semibold text-text-primary">
        การแจ้งเตือน
      </h2>
      {unreadCount > 0 && (
        <button
          type="button"
          onClick={() => void markAllAsRead()}
          className="ring-focus rounded-md px-1.5 py-0.5 text-label-md font-medium text-primary transition-colors hover:text-primary/80"
        >
          อ่านทั้งหมดแล้ว
        </button>
      )}
    </div>
  );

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
          "press ring-focus relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-text-primary md:h-9 md:w-9",
          open && "bg-surface-container-low text-text-primary",
        )}
      >
        <Bell className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="money tabular-nums absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold leading-none text-white ring-2 ring-surface md:right-0.5 md:top-0.5"
          >
            {badgeLabel}
          </span>
        )}
      </button>

      {/* Desktop Popover Dropdown */}
      {open && isDesktop && (
        <section
          role="dialog"
          aria-label="การแจ้งเตือน"
          className="animate-scale-in absolute right-0 top-full z-50 mt-2 flex max-h-[480px] w-96 flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface-container-lowest shadow-float"
        >
          {panelHeader}
          <NotificationListContent onSelect={handleSelect} />
        </section>
      )}

      {/* Mobile Bottom Sheet */}
      {mounted &&
        open &&
        !isDesktop &&
        createPortal(
          <div
            role="presentation"
            className="animate-fade-in fixed inset-0 z-[100] flex items-end bg-slate-950/50 backdrop-blur-[4px]"
            onPointerDown={(event) => {
              if (event.target === event.currentTarget) close();
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-label="การแจ้งเตือน"
              style={
                dragOffset > 0
                  ? { transform: `translateY(${dragOffset}px)` }
                  : undefined
              }
              className={cn(
                "animate-slide-up flex h-[78dvh] max-h-[80dvh] w-full flex-col overflow-hidden rounded-t-2xl border-t border-border-subtle bg-surface-container-lowest pb-[env(safe-area-inset-bottom)] shadow-float",
                dragOffset === 0 && "transition-transform duration-200",
              )}
            >
              <div
                onTouchStart={handleSheetTouchStart}
                onTouchMove={handleSheetTouchMove}
                onTouchEnd={handleSheetTouchEnd}
                className="shrink-0 touch-none"
              >
                <div className="mx-auto mb-1 mt-2.5 h-1 w-10 rounded-full bg-outline-variant" />
                {panelHeader}
              </div>
              <NotificationListContent onSelect={handleSelect} />
            </section>
          </div>,
          document.body,
        )}
    </div>
  );
}
