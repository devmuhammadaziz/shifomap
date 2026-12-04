"use client"

import { createContext, useContext, useMemo, useState, type ReactNode } from "react"

type MobileNavCtx = {
  open: boolean
  setOpen: (v: boolean) => void
  toggle: () => void
}

const Ctx = createContext<MobileNavCtx | null>(null)

export function MobileNavProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const value = useMemo(
    () => ({
      open,
      setOpen,
      toggle: () => setOpen((v) => !v),
    }),
    [open]
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useMobileNav() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error("useMobileNav must be used within MobileNavProvider")
  return ctx
}
