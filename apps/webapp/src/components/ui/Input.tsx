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
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & FieldProps) {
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
        <input
          id={inputId}
          className={cn(
            'h-12 w-full rounded-[14px] border border-border bg-surface px-4 text-[15px] font-medium text-text-1 placeholder:text-text-3 sy-ring',
            leftIcon ? 'pl-11' : undefined,
            error ? 'border-err' : undefined
          )}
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
            'h-12 w-full appearance-none rounded-[14px] border border-border bg-surface px-4 text-[15px] font-medium text-text-1 sy-ring',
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
        className="h-12 w-full rounded-full border-0 bg-surface-muted px-5 pr-12 text-[15px] font-medium text-text-1 placeholder:text-text-3 sy-ring"
        {...rest}
      />
      <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2">
        <SearchNormal1 size={18} color="var(--text-3)" variant="Linear" />
      </span>
    </div>
  )
}
