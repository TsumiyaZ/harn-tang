import { Icon } from "@/components/ui/icon";

export function PageSkeleton({ label = "กำลังโหลด..." }: { label?: string }) {
  return (
    <div className="min-h-dvh bg-surface">
      <div className="sticky top-0 z-40 h-14 w-full border-b border-border-subtle/60 bg-surface/90 backdrop-blur" />
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-center px-4 py-24">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary-fixed text-primary">
          <Icon name="progress_activity" size={26} className="animate-spin" />
        </span>
        <p className="mt-4 text-body-md text-on-surface-variant">{label}</p>
      </div>
    </div>
  );
}
