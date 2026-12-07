import {
  forwardRef,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

type Variant = "primary" | "secondary" | "ghost" | "soft" | "danger" | "success";
type Size = "sm" | "md" | "lg" | "icon";

const variantStyles: Record<Variant, string> = {
  primary:
    "bg-brand-gradient text-on-primary shadow-[0_6px_16px_rgba(37,99,235,0.24)] hover:brightness-[1.03]",
  secondary:
    "border border-border-subtle bg-surface-container-lowest text-text-primary hover:bg-surface-card hover:border-primary/35",
  ghost:
    "text-on-surface-variant hover:bg-surface-container-low hover:text-primary",
  soft:
    "bg-surface-container-low text-primary border border-primary/20 hover:bg-primary-fixed/60",
  danger:
    "border border-you-owe/25 bg-you-owe/10 text-you-owe hover:bg-you-owe/15",
  success:
    "border border-owed-to-you/25 bg-owed-to-you/10 text-owed-to-you hover:bg-owed-to-you/15",
};

const sizeStyles: Record<Size, string> = {
  sm: "h-10 min-h-10 rounded-xl px-3 text-label-md",
  md: "h-11 min-h-11 rounded-xl px-4 text-label-lg",
  lg: "h-12 min-h-12 rounded-xl px-5 text-label-lg",
  icon: "h-11 w-11 min-h-11 rounded-xl",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: ReactNode;
  iconRight?: ReactNode;
  fullWidth?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    {
      variant = "primary",
      size = "md",
      loading = false,
      icon,
      iconRight,
      fullWidth,
      className,
      children,
      disabled,
      ...props
    },
    ref,
  ) {
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          "press ring-focus inline-flex items-center justify-center gap-2 font-semibold transition-all disabled:pointer-events-none disabled:opacity-55",
          variantStyles[variant],
          sizeStyles[size],
          fullWidth && "w-full",
          className,
        )}
        {...props}
      >
        {loading ? (
          <span
            className={cn(
              "h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent",
              variant === "primary" && "border-white/60 border-t-transparent",
            )}
          />
        ) : (
          icon
        )}
        {children}
        {!loading && iconRight}
      </button>
    );
  },
);

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: string;
  label: string;
  filled?: boolean;
  size?: number;
  variant?: Variant;
}

export function IconButton({
  icon,
  label,
  filled,
  size = 22,
  variant = "ghost",
  className,
  ...props
}: IconButtonProps) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        "press ring-focus inline-flex h-11 w-11 items-center justify-center rounded-xl transition-colors",
        variantStyles[variant],
        className,
      )}
      {...props}
    >
      <Icon name={icon} filled={filled} size={size} />
    </button>
  );
}
