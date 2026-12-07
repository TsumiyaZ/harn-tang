"use client";

import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export const inputBase =
  "h-12 w-full rounded-xl border border-border-subtle bg-surface-container-lowest px-4 text-body-lg text-text-primary placeholder:text-outline/70 transition-all focus:outline-none focus:ring-2 focus:ring-primary-container/35 focus:border-primary-container";

interface FieldProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}

export function Field({ label, hint, error, htmlFor, className, children }: FieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="block text-label-lg font-semibold text-text-primary"
        >
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-label-md font-medium text-you-owe">{error}</p>
      ) : hint ? (
        <p className="text-label-md text-text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export const TextInput = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(function TextInput({ className, ...props }, ref) {
  return <input ref={ref} className={cn(inputBase, className)} {...props} />;
});

export function MoneyInput({
  value,
  onChange,
  placeholder = "0.00",
  className,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex h-12 items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-container-lowest px-4 transition-all focus-within:border-primary-container focus-within:ring-2 focus-within:ring-primary-container/35",
        className,
      )}
    >
      <span className="text-body-md font-semibold text-on-surface-variant">฿</span>
      <input
        type="number"
        inputMode="decimal"
        min={0}
        step="0.01"
        autoFocus={autoFocus}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="money min-w-0 flex-1 bg-transparent text-body-lg font-semibold text-text-primary outline-none placeholder:font-normal placeholder:text-outline/60"
      />
    </div>
  );
}
