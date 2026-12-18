"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, RefreshCw, WifiOff } from "lucide-react";
import { cn } from "@/lib/utils";

type PullPhase = "idle" | "pulling" | "ready" | "refreshing" | "done" | "error";

const DEADZONE_PX = 6;
const TRIGGER_PX = 115;
const HOLD_PX = 72;
const MAX_PULL_PX = 260;
const RESISTANCE_PX = 280;
const MIN_SPIN_MS = 450;
const DONE_HOLD_MS = 580;
const ERROR_HOLD_MS = 950;
const SETTLE_MS = 260;

const RING_RADIUS = 8;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function isBlockedTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;

  if (
    target.closest(
      '[role="dialog"], [role="menu"], [data-no-ptr], input, textarea, select',
    )
  ) {
    return true;
  }

  // If the touch started inside a nested scrollable container that is not at top, let it scroll naturally.
  let el: HTMLElement | null = target;
  while (el && el !== document.body && el !== document.documentElement) {
    if (el.scrollTop > 0) {
      const overflowY = window.getComputedStyle(el).overflowY;
      if (
        overflowY === "auto" ||
        overflowY === "scroll" ||
        overflowY === "overlay"
      ) {
        return true;
      }
    }
    el = el.parentElement;
  }

  return false;
}

function isOverlayOpen(): boolean {
  if (typeof document === "undefined") return false;
  if (document.body.style.overflow === "hidden") return true;
  return Boolean(document.querySelector('[role="dialog"], [role="menu"]'));
}

export function PullToRefresh({
  enabled = true,
  onRefresh,
  children,
  className,
}: {
  enabled?: boolean;
  onRefresh: () => Promise<boolean>;
  children: ReactNode;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onRefreshRef = useRef(onRefresh);
  const phaseRef = useRef<PullPhase>("idle");
  const pullPxRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  const [phase, setPhase] = useState<PullPhase>("idle");
  const [pullPx, setPullPx] = useState(0);
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    onRefreshRef.current = onRefresh;
  }, [onRefresh]);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    pullPxRef.current = pullPx;
  }, [pullPx]);

  useEffect(() => {
    const el = containerRef.current;
    if (!enabled || !el) return;

    let tracking = false;
    let engaged = false;
    let crossed = false;
    let startX = 0;
    let startY = 0;

    function clearTimers() {
      for (const id of timersRef.current) {
        window.clearTimeout(id);
      }
      timersRef.current = [];
    }

    function schedule(fn: () => void, ms: number) {
      const id = window.setTimeout(() => {
        timersRef.current = timersRef.current.filter((t) => t !== id);
        fn();
      }, ms);
      timersRef.current.push(id);
    }

    function resetToIdle() {
      setAnimating(true);
      setPullPx(0);
      pullPxRef.current = 0;
      schedule(() => {
        setPhase("idle");
        phaseRef.current = "idle";
        setAnimating(false);
      }, SETTLE_MS);
    }

    function onTouchStart(event: TouchEvent) {
      const current = phaseRef.current;
      if (current === "refreshing" || current === "done" || current === "error") {
        return;
      }
      if (event.touches.length !== 1) return;
      if (window.scrollY > 0) return;
      if (isOverlayOpen() || isBlockedTarget(event.target)) return;

      clearTimers();
      tracking = true;
      engaged = false;
      crossed = false;
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
    }

    function onTouchMove(event: TouchEvent) {
      if (!tracking) return;
      if (event.touches.length !== 1) {
        tracking = false;
        if (engaged) {
          engaged = false;
          resetToIdle();
        }
        return;
      }

      const touch = event.touches[0];
      const dx = touch.clientX - startX;
      const dy = touch.clientY - startY;

      if (!engaged) {
        if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 6) {
          tracking = false;
          return;
        }
        if (dy < 0 || window.scrollY > 0) {
          tracking = false;
          return;
        }
        if (dy < DEADZONE_PX) {
          return;
        }
        engaged = true;
        setAnimating(false);
      }

      if (dy <= DEADZONE_PX) {
        pullPxRef.current = 0;
        setPullPx(0);
        setPhase("idle");
        phaseRef.current = "idle";
        return;
      }

      if (event.cancelable) {
        event.preventDefault();
      }

      const effective = dy - DEADZONE_PX;
      const damped =
        Math.round(
          MAX_PULL_PX * (1 - Math.exp(-effective / RESISTANCE_PX)) * 10,
        ) / 10;

      pullPxRef.current = damped;
      setPullPx(damped);

      if (damped >= TRIGGER_PX) {
        if (!crossed) {
          crossed = true;
          try {
            navigator.vibrate?.(10);
          } catch {
            // Haptics unsupported
          }
        }
        if (phaseRef.current !== "ready") {
          phaseRef.current = "ready";
          setPhase("ready");
        }
      } else {
        crossed = false;
        if (phaseRef.current !== "pulling") {
          phaseRef.current = "pulling";
          setPhase("pulling");
        }
      }
    }

    async function finishPull() {
      if (!tracking) return;
      tracking = false;

      if (!engaged) return;
      engaged = false;

      if (pullPxRef.current < TRIGGER_PX) {
        resetToIdle();
        return;
      }

      setAnimating(true);
      phaseRef.current = "refreshing";
      setPhase("refreshing");
      pullPxRef.current = HOLD_PX;
      setPullPx(HOLD_PX);

      const startedAt = Date.now();
      let ok = false;
      try {
        ok = await onRefreshRef.current();
      } catch {
        ok = false;
      }

      const remainingSpin = Math.max(0, MIN_SPIN_MS - (Date.now() - startedAt));
      schedule(() => {
        const resultPhase: PullPhase = ok ? "done" : "error";
        phaseRef.current = resultPhase;
        setPhase(resultPhase);

        schedule(
          () => {
            resetToIdle();
          },
          ok ? DONE_HOLD_MS : ERROR_HOLD_MS,
        );
      }, remainingSpin);
    }

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", finishPull, { passive: true });
    el.addEventListener("touchcancel", finishPull, { passive: true });

    return () => {
      clearTimers();
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", finishPull);
      el.removeEventListener("touchcancel", finishPull);
    };
  }, [enabled]);

  const progress = Math.min(1, pullPx / TRIGGER_PX);
  const visible = phase !== "idle" || pullPx > 0;
  const contentOffset = Math.round(pullPx * 0.92);
  const indicatorY = Math.round(Math.max(-20, contentOffset / 2 - 18));
  const indicatorOpacity =
    phase === "refreshing" || phase === "done" || phase === "error"
      ? 1
      : Math.min(1, pullPx / 36);
  const indicatorScale =
    phase === "ready" ? 1.05 : phase === "idle" ? 0.9 : 0.88 + 0.12 * progress;

  const shouldTransformContent = contentOffset > 0 || animating;

  const statusText =
    phase === "ready"
      ? "ปล่อยเพื่ออัปเดต"
      : phase === "refreshing"
        ? "กำลังอัปเดต..."
        : phase === "done"
          ? "อัปเดตแล้ว"
          : phase === "error"
            ? "อัปเดตไม่สำเร็จ"
            : "ดึงลงเพื่ออัปเดต";

  return (
    <div ref={containerRef} className={cn("relative flex min-w-0 flex-1 flex-col", className)}>
      {visible && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-center md:left-60"
        >
          <div
            style={{
              transform: `translate3d(0, ${indicatorY}px, 0) scale(${indicatorScale})`,
              opacity: indicatorOpacity,
              transition: animating
                ? "transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease"
                : "border-color 150ms ease",
            }}
            className={cn(
              "inline-flex items-center gap-2 rounded-full border bg-surface-container-lowest/95 px-3.5 py-2 shadow-float backdrop-blur-md",
              phase === "ready" || phase === "refreshing"
                ? "border-primary/35"
                : phase === "done"
                  ? "border-owed-to-you/40"
                  : phase === "error"
                    ? "border-you-owe/35"
                    : "border-border-subtle",
            )}
          >
            <span className="relative grid h-5 w-5 shrink-0 place-items-center">
              {(phase === "pulling" || phase === "ready") && (
                <>
                  <svg
                    viewBox="0 0 20 20"
                    className="h-5 w-5 -rotate-90"
                    aria-hidden="true"
                  >
                    <circle
                      cx="10"
                      cy="10"
                      r={RING_RADIUS}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      className="text-border-subtle"
                    />
                    <circle
                      cx="10"
                      cy="10"
                      r={RING_RADIUS}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeDasharray={RING_CIRCUMFERENCE}
                      strokeDashoffset={RING_CIRCUMFERENCE * (1 - progress)}
                      className="text-primary"
                    />
                  </svg>
                  <RefreshCw
                    style={{ transform: `rotate(${Math.round(progress * 210)}deg)` }}
                    className={cn(
                      "absolute h-3 w-3 transition-colors",
                      phase === "ready" ? "text-primary" : "text-on-surface-variant",
                    )}
                    strokeWidth={2.25}
                    aria-hidden="true"
                  />
                </>
              )}

              {phase === "refreshing" && (
                <RefreshCw
                  className="h-4 w-4 animate-spin text-primary"
                  strokeWidth={2.25}
                  aria-hidden="true"
                />
              )}

              {phase === "done" && (
                <Check
                  className="h-4 w-4 animate-pop text-owed-to-you"
                  strokeWidth={2.5}
                  aria-hidden="true"
                />
              )}

              {phase === "error" && (
                <WifiOff
                  className="h-4 w-4 text-you-owe"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              )}
            </span>

            <span
              className={cn(
                "text-label-sm font-semibold transition-colors",
                phase === "ready" || phase === "refreshing"
                  ? "text-primary"
                  : phase === "done"
                    ? "text-owed-to-you"
                    : phase === "error"
                      ? "text-you-owe"
                      : "text-on-surface-variant",
              )}
            >
              {statusText}
            </span>
          </div>
        </div>
      )}

      <div
        style={
          shouldTransformContent
            ? {
                transform: `translate3d(0, ${contentOffset}px, 0)`,
                transition: animating
                  ? "transform 260ms cubic-bezier(0.22, 1, 0.36, 1)"
                  : undefined,
              }
            : undefined
        }
        className="flex min-w-0 flex-1 flex-col"
      >
        {children}
      </div>
    </div>
  );
}
