export function PageSkeleton({ label = "กำลังโหลด..." }: { label?: string }) {
  return (
    <div className="flex min-h-dvh bg-surface">
      <div className="hidden w-60 shrink-0 border-r border-border-subtle bg-surface-container-lowest p-4 md:block lg:w-64">
        <div className="shimmer h-8 w-28 rounded-xl" />
        <div className="shimmer mt-5 h-10 w-full rounded-xl" />
        <div className="mt-6 space-y-2">
          <div className="shimmer h-9 w-full rounded-xl" />
          <div className="shimmer h-9 w-full rounded-xl" />
          <div className="shimmer h-9 w-full rounded-xl" />
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className="h-14 border-b border-border-subtle/80 bg-surface/90 md:hidden" />
        <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 md:px-8 md:py-8">
          <div className="space-y-2">
            <div className="shimmer h-4 w-24 rounded-md" />
            <div className="shimmer h-8 w-52 rounded-lg" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="shimmer h-32 rounded-2xl" />
            <div className="shimmer h-32 rounded-2xl" />
            <div className="shimmer hidden h-32 rounded-2xl lg:block" />
          </div>
          <p className="pt-2 text-center text-label-md text-text-muted">
            {label}
          </p>
        </div>
      </div>
    </div>
  );
}
