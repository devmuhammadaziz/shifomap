'use client'

import { useState } from 'react'
import { cn } from '@/lib/utils'

export function UserAvatar({
  src,
  name,
  className,
  textClassName,
}: {
  src?: string | null
  name: string
  className?: string
  textClassName?: string
}) {
  const [failed, setFailed] = useState(false)
  const initial = (name || 'A').charAt(0).toUpperCase()
  const showPhoto = Boolean(src) && !failed

  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-100 text-blue-700',
        className
      )}
    >
      {showPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src!}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className={cn('font-semibold', textClassName)}>{initial}</span>
      )}
    </div>
  )
}
