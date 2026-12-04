import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export function TableToolbar({
  left,
  right,
  className,
}: {
  left?: ReactNode
  right?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('mb-4 flex flex-wrap items-center justify-between gap-3', className)}>
      <div className="flex items-center gap-2">{left}</div>
      <div className="flex items-center gap-2">{right}</div>
    </div>
  )
}

export function Table({
  headers,
  children,
  className,
}: {
  headers: string[]
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('overflow-x-auto rounded-[20px] border border-border bg-surface', className)}>
      <table className="w-full min-w-[640px] border-collapse text-left">
        <thead className="sticky top-0 bg-surface-muted">
          <tr>
            {headers.map((h) => (
              <th
                key={h}
                className="h-11 px-4 text-[12px] font-bold uppercase tracking-wide text-text-3"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}

export function TableRow({
  children,
  className,
  onClick,
}: {
  children: ReactNode
  className?: string
  onClick?: () => void
}) {
  return (
    <tr
      onClick={onClick}
      className={cn(
        'h-14 border-t border-border hover:bg-surface-muted/60',
        onClick && 'cursor-pointer',
        className
      )}
    >
      {children}
    </tr>
  )
}

export function TableCell({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return <td className={cn('px-4 text-[14px] font-medium text-text-2', className)}>{children}</td>
}

export function Pagination({
  page,
  pageSize = 24,
  total,
  onChange,
}: {
  page: number
  pageSize?: number
  total: number
  onChange: (page: number) => void
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  return (
    <div className="mt-4 flex items-center justify-between gap-3">
      <p className="text-caption">
        {total} ta · sahifa {page}/{pages}
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
          className="h-11 rounded-[14px] border border-border bg-surface px-4 text-[13px] font-bold text-text-1 disabled:opacity-50 sy-ring"
        >
          Oldingi
        </button>
        <button
          type="button"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
          className="h-11 rounded-[14px] border border-border bg-surface px-4 text-[13px] font-bold text-text-1 disabled:opacity-50 sy-ring"
        >
          Keyingi
        </button>
      </div>
    </div>
  )
}
