import type { ButtonHTMLAttributes, PropsWithChildren } from 'react'
import { ArrowRight } from 'iconsax-react'
import { cn } from '@/lib/cn'

type Variant = 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger' | 'icon'
type Size = 'sm' | 'md' | 'lg'

type ButtonProps = PropsWithChildren<
  ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: Variant
    size?: Size
    loading?: boolean
  }
>

const sizeClass: Record<Size, string> = {
  sm: 'h-9 px-3 text-[13px]',
  md: 'h-11 px-4 text-[15px]',
  lg: 'h-[52px] px-5 text-[15px]',
}

export function Button({
  children,
  className,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  type = 'button',
  ...rest
}: ButtonProps) {
  const isIcon = variant === 'icon'
  const base =
    'inline-flex items-center justify-center gap-2 font-bold transition active:scale-95 disabled:opacity-50 disabled:shadow-none disabled:pointer-events-none sy-ring'

  const variants: Record<Variant, string> = {
    primary:
      'rounded-[14px] bg-grad-brand text-white shadow-[var(--shadow-cta)] hover:brightness-105',
    secondary:
      'rounded-[14px] border border-border bg-surface text-text-1 hover:bg-surface-muted',
    soft: 'rounded-[14px] bg-brand-50 text-brand-700 hover:bg-brand-100',
    ghost: 'rounded-[14px] bg-transparent text-text-2 hover:bg-surface-muted',
    danger: 'rounded-[14px] bg-err-bg text-err hover:brightness-95',
    icon: 'h-[60px] w-[60px] rounded-full bg-grad-brand text-white shadow-[var(--shadow-cta)]',
  }

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(base, variants[variant], !isIcon && sizeClass[size], className)}
      {...rest}
    >
      {loading ? (
        <span className="inline-flex gap-1" aria-hidden>
          <i className="h-1.5 w-1.5 rounded-full bg-current animate-pulse" />
          <i className="h-1.5 w-1.5 rounded-full bg-current animate-pulse [animation-delay:120ms]" />
          <i className="h-1.5 w-1.5 rounded-full bg-current animate-pulse [animation-delay:240ms]" />
        </span>
      ) : isIcon && !children ? (
        <ArrowRight size={24} color="#fff" variant="Linear" />
      ) : (
        children
      )}
    </button>
  )
}
