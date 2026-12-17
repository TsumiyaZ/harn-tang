"use client";

import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export const inputBase =
  "h-11 w-full rounded-xl border border-border-subtle bg-surface-container-lowest px-3.5 text-body-lg text-text-primary placeholder:text-text-muted/65 transition-colors focus:outline-none focus:border-primary-container focus:ring-2 focus:ring-primary-container/20 disabled:cursor-not-allowed disabled:bg-surface-container-low disabled:text-text-muted";

interface FieldProps {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}

export function Field({
  label,
  hint,
  error,
  htmlFor,
  className,
  children,
}: FieldProps) {
  return (
    <div className={cn("space-y-1.5", className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="block text-label-lg font-medium text-text-primary"
        >
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-label-md font-medium text-you-owe">{error}</p>
      ) : hint ? (
        <p className="text-label-sm leading-relaxed text-text-muted">{hint}</p>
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
  id,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
  id?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-11 items-center gap-1.5 rounded-xl border border-border-subtle bg-surface-container-lowest px-3.5 transition-colors focus-within:border-primary-container focus-within:ring-2 focus-within:ring-primary-container/20",
        className,
      )}
    >
      <span className="text-body-md font-semibold text-text-muted">฿</span>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={0}
        step="0.01"
        autoFocus={autoFocus}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="money min-w-0 flex-1 bg-transparent text-body-lg font-semibold text-text-primary outline-none placeholder:font-normal placeholder:text-text-muted/60"
      />
    </div>
  );
}
