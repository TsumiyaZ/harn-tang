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
    size === "lg"
      ? "h-12 w-12 rounded-2xl"
      : size === "sm"
        ? "h-7 w-7 rounded-lg"
        : "h-8 w-8 rounded-xl";
  const icon = size === "lg" ? 24 : size === "sm" ? 16 : 18;
  const text =
    size === "lg"
      ? "text-headline-md"
      : size === "sm"
        ? "text-title-md"
        : "text-headline-sm";

  return (
    <Link
      href={href}
      className={cn("inline-flex items-center gap-2.5", className)}
      aria-label="หารตังค์"
    >
      <span
        className={cn(
          "grid shrink-0 place-items-center bg-[#2563eb] text-white dark:bg-[#3b82f6]",
          mark,
        )}
      >
        <Icon name="receipt_long" filled size={icon} />
      </span>
      <span className={cn("font-bold tracking-tight text-text-primary", text)}>
        หารตังค์
      </span>
    </Link>
  );
}
