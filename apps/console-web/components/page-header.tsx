import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function PageHeader({
  overline = "Console",
  title,
  description,
  actions,
  className,
}: {
  overline?: string
  title: string
  description?: string
  actions?: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4",
        className
      )}
    >
      <div className="min-w-0">
        {overline ? <p className="text-overline mb-2">{overline}</p> : null}
        <h1 className="text-[24px] font-semibold leading-[1.15] tracking-[-0.03em] text-[color:var(--ink)] sm:text-[28px]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-xl font-body text-[14px] font-medium text-[color:var(--ink-2)] sm:text-[15px]">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          {actions}
        </div>
      ) : null}
    </div>
  )
}
