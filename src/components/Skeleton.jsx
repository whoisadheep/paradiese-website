/**
 * Reusable shaped skeleton handoff placeholders matching real storefront,
 * order receipt, and admin workspace layouts.
 */

export function SkeletonBlock({ className = '' }) {
  return <div aria-hidden="true" className={`skeleton-shimmer rounded-xl ${className}`} />;
}

export function ProductCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="rounded-2xl bg-ivory border border-cream/90 overflow-hidden flex flex-col"
    >
      <SkeletonBlock className="aspect-[4/3] w-full rounded-none" />
      <div className="p-4 sm:p-5 space-y-3 flex-1 flex flex-col justify-between">
        <div className="space-y-2.5">
          <SkeletonBlock className="h-3 w-24 rounded-full" />
          <SkeletonBlock className="h-5 w-4/5 rounded-lg" />
          <SkeletonBlock className="h-3 w-full rounded-lg" />
          <div className="flex gap-1.5 pt-1">
            <SkeletonBlock className="h-6 w-12 rounded-full" />
            <SkeletonBlock className="h-6 w-12 rounded-full" />
            <SkeletonBlock className="h-6 w-12 rounded-full" />
          </div>
        </div>
        <div className="pt-3 border-t border-cream flex items-center justify-between gap-3">
          <SkeletonBlock className="h-6 w-20 rounded-lg" />
          <SkeletonBlock className="h-9 w-24 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export function PageRouteSkeleton() {
  return (
    <section
      aria-label="Loading page content"
      role="status"
      className="pt-28 sm:pt-32 lg:pt-36 pb-20 bg-ivory min-h-screen"
    >
      <div className="mx-auto max-w-[1500px] px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="space-y-3 max-w-2xl">
          <SkeletonBlock className="h-3.5 w-36 rounded-full" />
          <SkeletonBlock className="h-9 sm:h-11 w-3/4 rounded-xl" />
          <SkeletonBlock className="h-4 w-full rounded-lg" />
          <SkeletonBlock className="h-4 w-2/3 rounded-lg" />
        </div>

        <div className="flex gap-2.5 overflow-hidden">
          <SkeletonBlock className="h-9 w-28 rounded-full shrink-0" />
          <SkeletonBlock className="h-9 w-24 rounded-full shrink-0" />
          <SkeletonBlock className="h-9 w-28 rounded-full shrink-0" />
          <SkeletonBlock className="h-9 w-24 rounded-full shrink-0" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <ProductCardSkeleton />
          <ProductCardSkeleton />
          <ProductCardSkeleton />
          <ProductCardSkeleton />
        </div>
      </div>
    </section>
  );
}

export function OrderLookupSkeleton() {
  return (
    <section
      aria-label="Loading order details"
      role="status"
      className="pt-28 sm:pt-36 pb-24 px-4 bg-ivory min-h-[75vh]"
    >
      <div className="mx-auto max-w-2xl rounded-3xl bg-cream/55 border border-forest/15 p-7 sm:p-10 space-y-6">
        <div className="flex flex-col items-center space-y-3">
          <SkeletonBlock className="w-16 h-16 rounded-full" />
          <SkeletonBlock className="h-3 w-28 rounded-full" />
          <SkeletonBlock className="h-8 w-64 rounded-xl" />
          <SkeletonBlock className="h-4 w-72 rounded-lg" />
        </div>

        <div className="rounded-2xl bg-ivory border border-cream p-5 space-y-3">
          <div className="flex justify-between gap-4">
            <SkeletonBlock className="h-4 w-28 rounded-lg" />
            <SkeletonBlock className="h-4 w-36 rounded-lg" />
          </div>
          <div className="flex justify-between gap-4">
            <SkeletonBlock className="h-4 w-24 rounded-lg" />
            <SkeletonBlock className="h-4 w-32 rounded-lg" />
          </div>
          <div className="flex justify-between gap-4 pt-2 border-t border-cream">
            <SkeletonBlock className="h-5 w-24 rounded-lg" />
            <SkeletonBlock className="h-5 w-20 rounded-lg" />
          </div>
        </div>
      </div>
    </section>
  );
}

export function AdminDashboardSkeleton() {
  return (
    <div aria-label="Loading admin metrics" role="status" className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="rounded-2xl bg-cream/55 border border-forest/12 p-5 space-y-3"
          >
            <SkeletonBlock className="h-3.5 w-28 rounded-full" />
            <SkeletonBlock className="h-8 w-24 rounded-lg" />
            <SkeletonBlock className="h-3 w-36 rounded-lg" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 rounded-2xl bg-cream/45 border border-forest/12 p-5 space-y-3">
          <SkeletonBlock className="h-4 w-44 rounded-full" />
          <SkeletonBlock className="h-10 w-full rounded-xl" />
          <SkeletonBlock className="h-10 w-full rounded-xl" />
          <SkeletonBlock className="h-10 w-full rounded-xl" />
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-cream/45 border border-forest/12 p-5 space-y-3">
          <SkeletonBlock className="h-4 w-52 rounded-full" />
          <SkeletonBlock className="h-14 w-full rounded-xl" />
          <SkeletonBlock className="h-14 w-full rounded-xl" />
          <SkeletonBlock className="h-14 w-full rounded-xl" />
        </div>
      </div>
    </div>
  );
}
