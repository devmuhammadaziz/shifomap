import type { CSSProperties } from 'react'
import { cn } from '@/lib/cn'

export function Skeleton({
  className,
  style,
}: {
  className?: string
  style?: CSSProperties
}) {
  return <div className={cn('sy-skeleton rounded-[14px]', className)} style={style} />
}

export function SkeletonCard({ lines = 3 }: { lines?: number }) {
  return (
    <div className="rounded-[20px] border border-border bg-surface p-4 shadow-[var(--shadow-card)]">
      <Skeleton className="mb-3 h-10 w-10 rounded-[14px]" />
      <Skeleton className="mb-2 h-4 w-2/3" />
      {Array.from({ length: lines }).map((_, i) => (
        <Skeleton key={i} className="mb-2 h-3 w-full last:mb-0" />
      ))}
    </div>
  )
}

export function PageSkeleton() {
  return (
    <div className="space-y-4 p-5">
      <Skeleton className="h-8 w-40" />
      <Skeleton className="h-12 w-full rounded-full" />
      <Skeleton className="h-36 w-full rounded-[28px]" />
      <div className="grid grid-cols-2 gap-3">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  )
}
