import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'
import { SearchNormal1 } from 'iconsax-react'
import { cn } from '@/lib/cn'

type FieldProps = {
  label?: string
  error?: string
  leftIcon?: ReactNode
  className?: string
}

export function Input({
  label,
  error,
  leftIcon,
  className,
  id,
  onFocus,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & FieldProps) {
  const inputId = id || rest.name
  return (
    <label className={cn('flex min-w-0 flex-col gap-2', className)}>
      {label ? <span className="text-[13px] font-semibold text-text-2">{label}</span> : null}
      <div className="relative min-w-0">
        {leftIcon ? (
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-3">
            {leftIcon}
          </span>
        ) : null}
        <input
          id={inputId}
          className={cn(
            'box-border h-12 w-full min-w-0 max-w-full rounded-[16px] border border-border bg-surface px-4 text-[16px] font-medium text-[#0b0f1a] caret-[#1d4ed8] placeholder:text-[#98a2b3] sy-ring',
            leftIcon ? 'pl-11' : undefined,
            error ? 'border-err' : undefined
          )}
          onFocus={(e) => {
            onFocus?.(e)
            // Keep caret visible above Telegram keyboard
            requestAnimationFrame(() => {
              e.target.scrollIntoView({ block: 'center', behavior: 'smooth' })
            })
          }}
          {...rest}
        />
      </div>
      {error ? <span className="text-[12px] font-medium text-err">{error}</span> : null}
    </label>
  )
}

export function Select({
  label,
  error,
  leftIcon,
  className,
  children,
  id,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & FieldProps & { children: ReactNode }) {
  const inputId = id || rest.name
  return (
    <label className={cn('flex flex-col gap-2', className)}>
      {label ? <span className="text-[13px] font-semibold text-text-2">{label}</span> : null}
      <div className="relative">
        {leftIcon ? (
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-3">
            {leftIcon}
          </span>
        ) : null}
        <select
          id={inputId}
          className={cn(
            'h-12 w-full appearance-none rounded-[16px] border border-border bg-surface px-4 text-[16px] font-medium text-[#0b0f1a] sy-ring',
            leftIcon ? 'pl-11' : undefined,
            error ? 'border-err' : undefined
          )}
          {...rest}
        >
          {children}
        </select>
      </div>
      {error ? <span className="text-[12px] font-medium text-err">{error}</span> : null}
    </label>
  )
}

export function SearchInput({
  className,
  ...rest
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & { className?: string }) {
  return (
    <div className={cn('relative', className)}>
      <input
        type="search"
        className="h-12 w-full rounded-full border-0 bg-surface-muted px-5 pr-12 text-[16px] font-medium text-[#0b0f1a] caret-[#1d4ed8] placeholder:text-[#98a2b3] sy-ring"
        {...rest}
      />
      <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2">
        <SearchNormal1 size={18} color="var(--text-3)" variant="Linear" />
      </span>
    </div>
  )
}
