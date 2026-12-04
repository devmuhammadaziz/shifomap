"use client"

import { Menu, CloseCircle, ShieldTick } from "iconsax-react"
import { Button } from "@/components/ui/button"
import { useMobileNav } from "@/components/mobile-nav"

/** Sticky phone header — keeps content clear of the menu button. */
export function MobileTopbar() {
  const { open, toggle } = useMobileNav()

  return (
    <header
      className="sticky top-0 z-50 flex h-14 items-center justify-between gap-3 border-b border-[color:var(--line)] bg-white/95 px-4 backdrop-blur-md lg:hidden"
      style={{ paddingTop: "max(0px, env(safe-area-inset-top))" }}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[color:var(--blue)]">
          <ShieldTick size={16} color="#fff" variant="Bold" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-[14px] font-semibold text-[color:var(--ink)]">ShifoYoʻl</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[color:var(--ink-3)]">
            Console
          </p>
        </div>
      </div>
      <Button
        variant="icon"
        size="icon"
        onClick={toggle}
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
      >
        {open ? (
          <CloseCircle size={20} color="currentColor" variant="Linear" />
        ) : (
          <Menu size={20} color="currentColor" variant="Linear" />
        )}
      </Button>
    </header>
  )
}
