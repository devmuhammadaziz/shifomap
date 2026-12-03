'use client'

export function DashboardBootSkeleton() {
  return (
    <div className="flex h-screen overflow-hidden bg-[#F4F4F5]">
      <div className="hidden w-60 shrink-0 border-r border-zinc-200 bg-white lg:block">
        <div className="flex h-14 items-center gap-2 border-b border-zinc-200 px-4">
          <div className="sy-skeleton h-7 w-7 rounded-lg" />
          <div className="sy-skeleton h-3 w-20 rounded" />
        </div>
        <div className="space-y-2 p-4">
          {Array.from({ length: 7 }).map((_, i) => (
            <div key={i} className="sy-skeleton h-9 rounded-lg" style={{ opacity: 1 - i * 0.06 }} />
          ))}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex h-14 items-center justify-between border-b border-zinc-200 bg-white px-6">
          <div className="sy-skeleton h-4 w-40 rounded" />
          <div className="flex gap-2">
            <div className="sy-skeleton h-8 w-8 rounded-full" />
            <div className="sy-skeleton h-8 w-8 rounded-full" />
          </div>
        </div>
        <div className="space-y-4 p-6">
          <div className="sy-skeleton h-8 w-64 rounded-lg" />
          <div className="sy-skeleton h-4 w-80 rounded" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sy-skeleton h-24 rounded-xl" />
            <div className="sy-skeleton h-24 rounded-xl" />
            <div className="sy-skeleton h-24 rounded-xl" />
          </div>
          <div className="sy-skeleton h-52 rounded-xl" />
          <div className="sy-skeleton h-64 rounded-xl" />
        </div>
      </div>
    </div>
  )
}
