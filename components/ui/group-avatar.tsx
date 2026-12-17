import { cn } from "@/lib/utils";

const sizeStyles = {
  xs: "h-5 w-5 rounded-md text-xs",
  sm: "h-9 w-9 rounded-lg text-lg",
  md: "h-11 w-11 rounded-xl text-xl",
  lg: "h-12 w-12 rounded-xl text-2xl",
  xl: "h-14 w-14 rounded-2xl text-3xl",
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
