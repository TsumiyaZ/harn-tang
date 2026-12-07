import { cn } from "@/lib/utils";

interface IconProps {
  name: string;
  filled?: boolean;
  size?: number;
  className?: string;
  weight?: number;
}

export function Icon({
  name,
  filled = false,
  size = 24,
  className,
  weight = 400,
}: IconProps) {
  return (
    <span
      aria-hidden="true"
      className={cn("material-symbols-outlined select-none", className)}
      style={{
        fontSize: `${size}px`,
        fontVariationSettings: `'FILL' ${filled ? 1 : 0}, 'wght' ${weight}, 'GRAD' 0, 'opsz' 24`,
      }}
    >
      {name}
    </span>
  );
}
