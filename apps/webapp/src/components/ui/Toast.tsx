import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { TickCircle, InfoCircle, Danger } from 'iconsax-react'
import { cn } from '@/lib/cn'

type ToastTone = 'ok' | 'info' | 'err'

type ToastItem = {
  id: string
  message: string
  tone: ToastTone
}

type ToastApi = {
  show: (message: string, tone?: ToastTone) => void
}

const ToastContext = createContext<ToastApi | null>(null)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])

  const show = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setItems((prev) => [...prev, { id, message, tone }])
    window.setTimeout(() => {
      setItems((prev) => prev.filter((t) => t.id !== id))
    }, 3000)
  }, [])

  const api = useMemo(() => ({ show }), [show])

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 top-[calc(12px+var(--safe-top))] z-[1400] flex justify-center px-4">
        {items.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto mb-2 flex max-w-sm items-center gap-2 rounded-[16px] border border-[color:var(--border-soft)] bg-[color:var(--surface-glass)] px-4 py-3 shadow-[var(--shadow-float)] backdrop-blur-xl sy-reveal'
            )}
            role="status"
            aria-live="polite"
          >
            {t.tone === 'ok' ? (
              <TickCircle size={20} color="var(--ok)" variant="Bulk" />
            ) : t.tone === 'err' ? (
              <Danger size={20} color="var(--err)" variant="Bulk" />
            ) : (
              <InfoCircle size={20} color="var(--brand-600)" variant="Bulk" />
            )}
            <span className="text-[14px] font-semibold text-text-1">{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used within ToastProvider')
  return ctx
}
