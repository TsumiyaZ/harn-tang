import Link from "next/link";
import { cn } from "@/lib/utils";
import { Icon } from "@/components/ui/icon";

export function Brand({
  size = "md",
  href = "/groups",
  className,
}: {
  size?: "sm" | "md" | "lg";
  href?: string;
  className?: string;
}) {
  const mark =
    size === "lg" ? "h-16 w-16 rounded-2xl" : size === "sm" ? "h-8 w-8 rounded-lg" : "h-9 w-9 rounded-xl";
  const icon = size === "lg" ? 32 : size === "sm" ? 17 : 20;
  const text =
    size === "lg" ? "text-headline-lg" : size === "sm" ? "text-title-md" : "text-headline-sm";

  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5", className)}
      aria-label="หารตังค์"
    >
      <span
        className={cn(
          "grid place-items-center bg-brand-gradient text-on-primary shadow-[0_7px_18px_rgba(37,99,235,0.28)]",
          mark,
        )}
      >
        <Icon name="receipt_long" filled size={icon} />
      </span>
      <span className={cn("font-bold tracking-tight text-primary", text)}>
        หารตังค์
      </span>
    </Link>
  );
}
