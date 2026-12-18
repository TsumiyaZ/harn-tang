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
    "bg-[#0d9488] text-white shadow-soft hover:bg-[#0f766e] dark:bg-[#14b8a6] dark:text-slate-950 dark:hover:bg-[#2dd4bf]",
  secondary:
    "border border-border-subtle bg-surface-container-lowest text-text-primary hover:border-outline-variant hover:bg-surface-container-low/70",
  ghost:
    "text-on-surface-variant hover:bg-surface-container-low hover:text-text-primary",
  soft:
    "bg-primary-fixed text-primary border border-primary/15 hover:bg-primary-fixed-dim/80",
  danger:
    "border border-you-owe/25 bg-you-owe/10 text-you-owe hover:bg-you-owe/15",
  success:
    "border border-owed-to-you/25 bg-owed-to-you/10 text-owed-to-you hover:bg-owed-to-you/15",
};

const sizeStyles: Record<Size, string> = {
  sm: "min-h-11 rounded-xl px-3.5 text-label-md md:min-h-9 md:h-9",
  md: "min-h-11 rounded-xl px-4 text-label-lg md:h-10",
  lg: "min-h-12 rounded-xl px-5 text-label-lg",
  icon: "h-11 w-11 min-h-11 min-w-11 rounded-xl md:h-10 md:w-10 md:min-h-10 md:min-w-10",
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
          "press ring-focus inline-flex items-center justify-center gap-2 font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50",
          variantStyles[variant],
          sizeStyles[size],
          fullWidth && "w-full",
          className,
        )}
        {...props}
      >
        {loading ? (
          <span
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent opacity-80"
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
  size = 20,
  variant = "ghost",
  className,
  ...props
}: IconButtonProps) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        "press ring-focus inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors md:h-10 md:w-10",
        variantStyles[variant],
        className,
      )}
      {...props}
    >
      <Icon name={icon} filled={filled} size={size} />
    </button>
  );
}
