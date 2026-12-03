'use client'

import { createContext, useCallback, useContext, useMemo, useState } from 'react'

type PageMeta = {
  title: string
  subtitle: string
}

type ShellContextValue = {
  collapsed: boolean
  mobileOpen: boolean
  toggleSidebar: () => void
  closeMobile: () => void
  meta: PageMeta
  setMeta: (meta: PageMeta) => void
}

const ShellContext = createContext<ShellContextValue | null>(null)

export function ShellProvider({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [meta, setMetaState] = useState<PageMeta>({
    title: "ShifoYo'l",
    subtitle: '',
  })

  const toggleSidebar = useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileOpen((v) => !v)
      return
    }
    setCollapsed((v) => !v)
  }, [])
  const closeMobile = useCallback(() => setMobileOpen(false), [])
  const setMeta = useCallback((next: PageMeta) => {
    setMetaState((prev) =>
      prev.title === next.title && prev.subtitle === next.subtitle ? prev : next
    )
  }, [])

  const value = useMemo(
    () => ({ collapsed, mobileOpen, toggleSidebar, closeMobile, meta, setMeta }),
    [collapsed, mobileOpen, toggleSidebar, closeMobile, meta, setMeta]
  )

  return <ShellContext.Provider value={value}>{children}</ShellContext.Provider>
}

export function useShell() {
  const ctx = useContext(ShellContext)
  if (!ctx) throw new Error('useShell must be used within ShellProvider')
  return ctx
}
