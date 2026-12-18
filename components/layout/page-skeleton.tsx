export function PageSkeleton({ label = "กำลังโหลด..." }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-dvh flex-col items-center justify-center bg-surface px-6 text-center"
    >
      <div className="animate-fade-up flex flex-col items-center">
        <div className="relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-4 rounded-full bg-teal-400/15 blur-2xl dark:bg-teal-400/20"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/brand-logo.png"
            alt="หารตังค์"
            width={120}
            height={120}
            fetchPriority="high"
            className="animate-splash-float relative h-28 w-28 object-contain select-none sm:h-32 sm:w-32"
          />
        </div>

        <p className="mt-5 text-[28px] font-bold leading-tight tracking-tight text-text-primary">
          หารตังค์
        </p>

        <p className="mt-2 text-body-lg text-text-muted">{label}</p>
      </div>
    </div>
  );
}
