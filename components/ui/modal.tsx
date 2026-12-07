"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { IconButton } from "./button";

const emptySubscribe = () => () => {};

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  eyebrow?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg";
  className?: string;
  /** Center the dialog on every screen size instead of a mobile bottom sheet. */
  centered?: boolean;
}

const sizeStyles = {
  sm: "md:max-w-md",
  md: "md:max-w-lg",
  lg: "md:max-w-2xl",
};

export function Modal({
  open,
  onClose,
  title,
  description,
  eyebrow,
  children,
  footer,
  size = "md",
  className,
  centered = false,
}: ModalProps) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!mounted || !open) return null;

  return createPortal(
    <div
      className={cn(
        "animate-fade-in fixed inset-0 z-[100] flex justify-center bg-inverse-surface/45 backdrop-blur-[3px]",
        centered
          ? "items-center p-4"
          : "items-end md:items-center md:p-6",
      )}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        aria-modal="true"
        role="dialog"
        className={cn(
          "relative flex max-h-[92dvh] w-full flex-col overflow-hidden border border-border-subtle bg-surface-container-lowest shadow-float",
          centered
            ? "animate-scale-in rounded-3xl"
            : "animate-slide-up rounded-t-[28px] md:animate-scale-in md:rounded-3xl",
          sizeStyles[size],
          className,
        )}
      >
        {!centered && (
          <div className="mx-auto mt-2.5 h-1.5 w-11 shrink-0 rounded-full bg-border-subtle md:hidden" />
        )}

        {(title || description) && (
          <header className="flex items-start justify-between gap-3 px-5 pb-3 pt-4 md:px-6 md:pt-6">
            <div className="min-w-0">
              {eyebrow && (
                <p className="text-label-md font-semibold uppercase tracking-[0.12em] text-primary">
                  {eyebrow}
                </p>
              )}
              {title && (
                <h2 className="mt-0.5 text-headline-sm text-text-primary md:text-headline-md">
                  {title}
                </h2>
              )}
              {description && (
                <p className="mt-1 text-body-md leading-relaxed text-on-surface-variant">
                  {description}
                </p>
              )}
            </div>
            <IconButton
              icon="close"
              label="ปิด"
              onClick={onClose}
              className="shrink-0 bg-surface-card"
            />
          </header>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 md:px-6 md:pb-6">
          {children}
        </div>

        {footer && (
          <footer className="shrink-0 border-t border-border-subtle bg-surface-container-lowest px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 md:px-6 md:pb-5">
            {footer}
          </footer>
        )}
      </section>
    </div>,
    document.body,
  );
}
