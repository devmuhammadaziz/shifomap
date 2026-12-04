import type { CSSProperties } from 'react'
import { Skeleton as UiSkeleton, SkeletonCard, PageSkeleton } from '@/components/ui/Skeleton'

/** Legacy re-exports + home-specific skeleton */
export function Skeleton({ className = '', style }: { className?: string; style?: CSSProperties }) {
  return <UiSkeleton className={className} style={style} />
}

export function HomeSkeleton() {
  return (
    <div className="space-y-5 pt-2">
      <UiSkeleton className="h-12 w-full rounded-full" />
      <UiSkeleton className="h-20 w-full rounded-[20px]" />
      <UiSkeleton className="h-40 w-full rounded-[28px]" />
      <div className="grid grid-cols-2 gap-3">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <SkeletonCard key={i} lines={2} />
        ))}
      </div>
      <UiSkeleton className="h-5 w-32" />
      <div className="flex gap-3 overflow-hidden">
        {[1, 2, 3].map((i) => (
          <UiSkeleton key={i} className="h-44 w-60 shrink-0 rounded-[20px]" />
        ))}
      </div>
      <PageSkeleton />
    </div>
  )
}
