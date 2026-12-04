import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Stack of tappable cards for phone — use with `md:hidden`. */
export function MobileList({
  children,
  className,
  empty,
}: {
  children: ReactNode
  className?: string
  empty?: ReactNode
}) {
  const hasKids = Array.isArray(children) ? children.length > 0 : Boolean(children)
  if (!hasKids && empty) {
    return (
      <div className="rounded-[28px] border border-[color:var(--line)] bg-white px-4 py-10 text-center text-[13px] font-medium text-[color:var(--ink-3)] shadow-editorial">
        {empty}
      </div>
    )
  }
  return <div className={cn("space-y-3 md:hidden", className)}>{children}</div>
}

export function MobileCard({
  children,
  className,
  onClick,
}: {
  children: ReactNode
  className?: string
  onClick?: () => void
}) {
  const Comp = onClick ? "button" : "div"
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cn(
        "block w-full rounded-[24px] border border-[color:var(--line)] bg-white p-4 text-left shadow-editorial",
        onClick && "transition active:scale-[0.99]",
        className
      )}
    >
      {children}
    </Comp>
  )
}

export function MobileRow({
  label,
  value,
  mono,
}: {
  label: string
  value: ReactNode
  mono?: boolean
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-1.5">
      <span className="shrink-0 text-[12px] font-semibold uppercase tracking-[0.08em] text-[color:var(--ink-3)]">
        {label}
      </span>
      <span
        className={cn(
          "min-w-0 text-right text-[14px] font-semibold text-[color:var(--ink)] break-all",
          mono && "font-mono text-[12px] font-medium"
        )}
      >
        {value ?? "—"}
      </span>
    </div>
  )
}

/** Desktop-only table shell with smooth horizontal scroll on mid sizes. */
export function DesktopTableShell({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "hidden md:block -mx-1 overflow-x-auto overscroll-x-contain [-webkit-overflow-scrolling:touch]",
        className
      )}
    >
      <div className="min-w-[720px] px-1">{children}</div>
    </div>
  )
}

/** Full-width filter grid that stacks on phones. */
export function FilterToolbar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:flex xl:flex-wrap xl:items-center",
        className
      )}
    >
      {children}
    </div>
  )
}
