import { cn } from '@/lib/cn'

type Size = 32 | 40 | 48 | 56 | 64

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}

export function Avatar({
  name,
  src,
  size = 40,
  stacked = false,
  className,
}: {
  name: string
  src?: string | null
  size?: Size
  stacked?: boolean
  className?: string
}) {
  return (
    <div
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-grad-brand text-white',
        stacked && 'ring-2 ring-white',
        className
      )}
      style={{ width: size, height: size }}
      aria-hidden={!name}
    >
      {src ? (
        <img src={src} alt="" className="h-full w-full object-cover" />
      ) : (
        <span
          className="font-bold"
          style={{ fontSize: size <= 32 ? 11 : size <= 40 ? 13 : 16 }}
        >
          {initials(name || 'SY')}
        </span>
      )}
    </div>
  )
}
