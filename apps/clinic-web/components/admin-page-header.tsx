'use client'

import type { ReactNode } from 'react'

/** Admin list/dashboard page header recipe: h1 + caption left, actions right. */
export function AdminPageHeader({
  title,
  caption,
  actions,
}: {
  title: string
  caption?: string
  actions?: ReactNode
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[26px] font-extrabold tracking-tight text-[color:var(--text-1)]">
          {title}
        </h1>
        {caption ? (
          <p className="mt-1 text-sm font-medium text-[color:var(--text-2)]">{caption}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  )
}
