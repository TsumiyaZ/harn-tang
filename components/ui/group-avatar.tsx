import { cn } from "@/lib/utils";

const sizeStyles = {
  xs: "h-6 w-6 rounded-md text-xs",
  sm: "h-10 w-10 rounded-xl text-lg",
  md: "h-14 w-14 rounded-xl text-2xl",
  lg: "h-16 w-16 rounded-2xl text-3xl",
  xl: "h-20 w-20 rounded-2xl text-4xl",
  "2xl": "h-20 w-20 sm:h-24 sm:w-24 rounded-2xl text-4xl",
};

export function GroupAvatar({
  emoji,
  imageUrl,
  name,
  size = "md",
  className,
}: {
  emoji: string;
  imageUrl?: string;
  name?: string;
  size?: keyof typeof sizeStyles;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden bg-surface-container-low",
        imageUrl && "border border-border-subtle",
        sizeStyles[size],
        className,
      )}
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt={name ? `รูปกลุ่ม ${name}` : "รูปกลุ่ม"}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ) : (
        <span aria-hidden="true" className="leading-none">
          {emoji}
        </span>
      )}
    </span>
  );
}
