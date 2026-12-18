"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

type ToastTone = "success" | "info" | "error";

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  toast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const toneStyles: Record<
  ToastTone,
  { wrap: string; icon: string; bar: string; name: string }
> = {
  success: {
    wrap: "border-owed-to-you/25 bg-surface-container-lowest/95 text-text-primary",
    icon: "bg-owed-to-you/15 text-owed-to-you",
    bar: "bg-owed-to-you/70",
    name: "check_circle",
  },
  info: {
    wrap: "border-primary/20 bg-surface-container-lowest/95 text-text-primary",
    icon: "bg-primary-fixed text-primary",
    bar: "bg-primary/70",
    name: "info",
  },
  error: {
    wrap: "border-you-owe/25 bg-surface-container-lowest/95 text-text-primary",
    icon: "bg-you-owe/15 text-you-owe",
    bar: "bg-you-owe/70",
    name: "error",
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts((previous) => previous.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback((message: string, tone: ToastTone = "success") => {
    idRef.current += 1;
    const id = idRef.current;
    setToasts((previous) => [
      ...previous.slice(-2),
      { id, message, tone },
    ]);
    const timer = setTimeout(() => {
      setToasts((previous) => previous.filter((item) => item.id !== id));
      timers.current.delete(id);
    }, 2600);
    timers.current.set(id, timer);
  }, []);

  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach((timer) => clearTimeout(timer));
      map.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-[120] flex flex-col items-center gap-2 px-4"
      >
        {toasts.map((item) => {
          const tone = toneStyles[item.tone];
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => dismiss(item.id)}
              className={cn(
                "animate-toast-in press pointer-events-auto relative flex w-full max-w-sm items-center gap-2.5 overflow-hidden rounded-2xl border px-4 py-3 text-left shadow-float backdrop-blur-md",
                tone.wrap,
              )}
            >
              <span
                className={cn(
                  "animate-pop flex h-7 w-7 shrink-0 items-center justify-center rounded-full",
                  tone.icon,
                )}
              >
                <Icon name={tone.name} size={17} filled />
              </span>
              <span className="text-body-md font-medium leading-snug">
                {item.message}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "animate-toast-bar absolute bottom-0 left-0 h-[2px] w-full origin-left",
                  tone.bar,
                )}
              />
            </button>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used inside <ToastProvider>");
  }
  return context.toast;
}
