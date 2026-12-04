import { Star1 } from 'iconsax-react'
import { Badge, Button, Card } from '@/components/ui'
import { formatDistance, type MockClinic } from '@/data/home-mock'
import { cn } from '@/lib/cn'

type Variant = 'carousel' | 'list'

export function ClinicCard({
  clinic,
  variant = 'list',
  onOpen,
  onBook,
  className,
}: {
  clinic: MockClinic
  variant?: Variant
  onOpen: () => void
  onBook?: () => void
  className?: string
}) {
  if (variant === 'carousel') {
    return (
      <button
        type="button"
        onClick={onOpen}
        className={cn(
          'w-[240px] shrink-0 snap-start overflow-hidden rounded-[20px] border border-border bg-surface text-left shadow-[var(--shadow-card)] transition active:scale-[0.98] sy-ring',
          className
        )}
      >
        <div className="relative h-28 w-full bg-surface-muted">
          <img src={clinic.coverUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
          <div className="absolute left-2 top-2 flex gap-1.5">
            <Badge tone="warn">
              <Star1 size={12} color="var(--warn)" variant="Bulk" />
              {clinic.rating.toFixed(1)}
            </Badge>
            <Badge tone={clinic.isOpen ? 'ok' : 'muted'}>
              {clinic.isOpen ? 'Hozir ochiq' : 'Yopiq'}
            </Badge>
          </div>
        </div>
        <div className="p-3.5">
          <p className="truncate text-[15px] font-bold text-text-1">{clinic.name}</p>
          <p className="mt-1 truncate text-[13px] font-medium text-text-3">
            {formatDistance(clinic.distanceKm)} · {clinic.city}
          </p>
        </div>
      </button>
    )
  }

  return (
    <Card pressable className={cn('overflow-hidden p-0', className)}>
      <button type="button" onClick={onOpen} className="block w-full text-left sy-ring">
        <div className="relative h-36 w-full bg-surface-muted">
          <img src={clinic.coverUrl} alt="" className="h-full w-full object-cover" loading="lazy" />
          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/40 to-transparent" />
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            <Badge tone="warn">
              <Star1 size={12} color="var(--warn)" variant="Bulk" />
              {clinic.rating.toFixed(1)}
              {clinic.reviews ? (
                <span className="opacity-70">({clinic.reviews})</span>
              ) : null}
            </Badge>
            <Badge tone={clinic.isOpen ? 'ok' : 'muted'}>
              {clinic.isOpen ? 'Hozir ochiq' : 'Yopiq'}
            </Badge>
          </div>
        </div>
        <div className="p-4">
          <p className="text-[16px] font-bold text-text-1">{clinic.name}</p>
          <p className="mt-1 text-[13px] font-medium text-text-3">
            {formatDistance(clinic.distanceKm)} · {clinic.city}
            {clinic.category ? ` · ${clinic.category}` : ''}
          </p>
          {clinic.tags.length ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {clinic.tags.slice(0, 4).map((tag) => (
                <Badge key={tag} tone="muted">
                  {tag}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>
      </button>
      {onBook ? (
        <div className="border-t border-border px-4 py-3">
          <Button variant="soft" className="w-full" onClick={onBook}>
            Bron qilish
          </Button>
        </div>
      ) : null}
    </Card>
  )
}
