import type { PropsWithChildren, ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { cn } from '@/lib/cn'
import { Button } from './Button'

type SheetProps = PropsWithChildren<{
  open: boolean
  onClose: () => void
  title?: string
  className?: string
}>

export function Sheet({ open, onClose, title, children, className }: SheetProps) {
  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[1200] flex items-end justify-center md:items-center">
          <motion.button
            type="button"
            aria-label="Yopish"
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal
            aria-label={title}
            className={cn(
              'relative z-10 w-full max-w-lg overflow-x-hidden rounded-t-[28px] border border-border bg-surface p-5 shadow-[var(--shadow-float)] md:rounded-[24px]',
              className
            )}
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 260, damping: 24 }}
          >
            <div className="mx-auto mb-4 h-1 w-9 rounded-full bg-border md:hidden" />
            {title ? <h3 className="text-h3 mb-4 truncate text-text-1">{title}</h3> : null}
            <div className="min-w-0 overflow-x-hidden">{children}</div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  )
}

export function Modal(props: SheetProps) {
  return <Sheet {...props} className={cn('md:mx-4', props.className)} />
}

export function ConfirmSheet({
  open,
  onClose,
  onConfirm,
  title,
  body,
  confirmLabel = 'Tasdiqlash',
  loading,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  body: ReactNode
  confirmLabel?: string
  loading?: boolean
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <div className="text-body mb-5">{body}</div>
      <div className="flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={onClose}>
          Bekor qilish
        </Button>
        <Button variant="danger" className="flex-1" loading={loading} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Sheet>
  )
}
