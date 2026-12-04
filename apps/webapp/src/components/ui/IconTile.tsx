import type { ComponentType } from 'react'
import { cn } from '@/lib/cn'

type IconProps = { size?: number | string; color?: string; variant?: 'Linear' | 'Outline' | 'TwoTone' | 'Bulk' | 'Bold' }

type Tone = 'brand' | 'ai' | 'reminder' | 'quiz' | 'ok' | 'danger' | 'solid'

const tones: Record<Tone, { wrap: string; color: string }> = {
  brand: { wrap: 'bg-brand-50', color: 'var(--brand-600)' },
  ai: { wrap: 'bg-brand-50', color: 'var(--brand-600)' },
  reminder: { wrap: 'bg-warn-bg', color: 'var(--warn)' },
  quiz: { wrap: 'bg-pink-bg', color: 'var(--pink)' },
  ok: { wrap: 'bg-ok-bg', color: 'var(--ok)' },
  danger: { wrap: 'bg-err-bg', color: 'var(--err)' },
  solid: { wrap: 'bg-grad-brand', color: '#fff' },
}

export function IconTile({
  icon: Icon,
  tone = 'brand',
  size = 40,
  className,
}: {
  icon: ComponentType<IconProps>
  tone?: Tone
  size?: 40 | 44 | 48
  className?: string
}) {
  const t = tones[tone]
  return (
    <div
      className={cn(
        'inline-flex items-center justify-center rounded-[14px]',
        t.wrap,
        className
      )}
      style={{ width: size, height: size }}
    >
      <Icon size={size <= 40 ? 20 : 24} color={t.color} variant="Bulk" />
    </div>
  )
}
