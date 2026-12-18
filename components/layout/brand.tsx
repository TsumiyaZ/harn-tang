import Link from "next/link";
import { cn } from "@/lib/utils";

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
      ? "h-12 w-12"
      : size === "sm"
        ? "h-7 w-7"
        : "h-9 w-9";
  const text =
    size === "lg"
      ? "text-headline-md"
      : size === "sm"
        ? "text-title-md"
        : "text-headline-sm";

  return (
    <Link
      href={href}
      className={cn("group inline-flex items-center gap-2", className)}
      aria-label="หารตังค์"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/icons/brand-logo.png"
        alt=""
        aria-hidden="true"
        className={cn(
          "shrink-0 object-contain transition-transform duration-200 group-hover:scale-105",
          mark,
        )}
      />
      <span className={cn("font-bold tracking-tight text-text-primary", text)}>
        หารตังค์
      </span>
    </Link>
  );
}
