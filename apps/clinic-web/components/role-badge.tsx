'use client'

import { cn } from '@/lib/utils'

export function RoleBadge({
  role,
  language,
  className,
}: {
  role?: string | null
  language?: string
  className?: string
}) {
  const doctor = role === 'doctor'
  const uz = language !== 'ru'
  const label = doctor ? (uz ? 'Shifokor' : 'Врач') : uz ? 'Klinika' : 'Клиника'

  return (
    <span
      className={cn(
        'inline-flex h-5 shrink-0 items-center rounded-md border px-1.5 text-[11px] font-medium',
        doctor
          ? 'border-blue-200 bg-blue-50 text-blue-700'
          : 'border-zinc-200 bg-zinc-100 text-zinc-600',
        className
      )}
    >
      {label}
    </span>
  )
}
