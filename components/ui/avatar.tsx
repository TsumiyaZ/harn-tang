import type { Member, MemberTone } from "@/lib/types";
import { cn } from "@/lib/utils";

const toneStyles: Record<MemberTone, string> = {
  blue: "bg-primary-fixed text-primary",
  green: "bg-tertiary-fixed text-tertiary",
  amber: "bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300",
  rose: "bg-rose-100 text-rose-600 dark:bg-rose-400/15 dark:text-rose-300",
  violet: "bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300",
  slate: "bg-secondary-container text-on-secondary-container",
  teal: "bg-teal-100 text-teal-700 dark:bg-teal-400/15 dark:text-teal-300",
};

const sizeStyles = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-8 w-8 text-label-sm",
  md: "h-9 w-9 text-label-md",
  lg: "h-10 w-10 text-title-md",
  xl: "h-12 w-12 text-title-md",
  "2xl": "h-16 w-16 text-headline-md",
  "3xl": "h-24 w-24 text-headline-lg",
};

interface AvatarProps {
  member?: Member;
  name?: string;
  tone?: MemberTone;
  size?: keyof typeof sizeStyles;
  ring?: boolean;
  className?: string;
  title?: string;
  src?: string;
}

export function Avatar({
  member,
  name,
  tone = "blue",
  size = "md",
  ring = false,
  className,
  title,
  src,
}: AvatarProps) {
  const label = name ?? member?.name ?? "?";
  const initial = label.trim().charAt(0).toUpperCase() || "?";
  const imageSrc = src ?? member?.picture;
  return (
    <span
      title={title ?? label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold",
        toneStyles[member?.tone ?? tone],
        sizeStyles[size],
        ring && "ring-2 ring-surface-container-lowest",
        className,
      )}
    >
      {imageSrc ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageSrc}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
        />
      ) : (
        initial
      )}
    </span>
  );
}

interface AvatarStackProps {
  members: Member[];
  max?: number;
  size?: keyof typeof sizeStyles;
  className?: string;
  ring?: boolean;
}

export function AvatarStack({
  members,
  max = 4,
  size = "sm",
  className,
  ring = true,
}: AvatarStackProps) {
  const visible = members.slice(0, max);
  const overflow = members.length - visible.length;

  return (
    <div className={cn("flex items-center -space-x-2.5", className)}>
      {visible.map((member) => (
        <Avatar
          key={member.id}
          member={member}
          size={size}
          ring={ring}
          className="border-2 border-surface-card"
        />
      ))}
      {overflow > 0 && (
        <span
          className={cn(
            "inline-flex items-center justify-center rounded-full border-2 border-surface-card bg-surface-container-high font-semibold text-primary",
            sizeStyles[size],
            "text-[10px]",
          )}
        >
          +{overflow}
        </span>
      )}
    </div>
  );
}
