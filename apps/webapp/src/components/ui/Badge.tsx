import { cn } from '@/lib/cn'

export type BookingStatus =
  | 'Kutilmoqda'
  | 'Tasdiqlangan'
  | 'Bemor kelgan'
  | 'Davomida'
  | 'Tugatildi'
  | 'Bekor qilingan'

const statusStyles: Record<BookingStatus, string> = {
  Kutilmoqda: 'bg-warn-bg text-[color:var(--warn)]',
  Tasdiqlangan: 'bg-brand-50 text-brand-700',
  'Bemor kelgan': 'bg-[color:color-mix(in_srgb,var(--accent-sky)_16%,white)] text-[color:var(--accent-sky)]',
  Davomida: 'bg-[color:color-mix(in_srgb,var(--accent-violet)_14%,white)] text-[color:var(--accent-violet)]',
  Tugatildi: 'bg-ok-bg text-ok',
  'Bekor qilingan': 'bg-err-bg text-err',
}

export function StatusChip({ status, className }: { status: BookingStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[12px] font-bold',
        statusStyles[status],
        className
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {status}
    </span>
  )
}

export function Badge({
  children,
  className,
  tone = 'brand',
}: {
  children: React.ReactNode
  className?: string
  tone?: 'brand' | 'ok' | 'warn' | 'err' | 'muted'
}) {
  const tones = {
    brand: 'bg-brand-50 text-brand-700',
    ok: 'bg-ok-bg text-ok',
    warn: 'bg-warn-bg text-[color:var(--warn)]',
    err: 'bg-err-bg text-err',
    muted: 'bg-surface-muted text-text-2',
  }
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[12px] font-bold',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  )
}
