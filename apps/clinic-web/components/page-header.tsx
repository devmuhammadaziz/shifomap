'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useShell } from '@/components/shell-context'

interface PageHeaderProps {
  title: string
  subtitle?: string
  actions?: React.ReactNode
  className?: string
}

/** Registers title into the shell TopBar and portals actions into it. */
export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  const { setMeta } = useShell()
  const [slot, setSlot] = useState<HTMLElement | null>(null)

  useEffect(() => {
    setMeta({ title, subtitle: subtitle ?? '' })
  }, [title, subtitle, setMeta])

  useEffect(() => {
    setSlot(document.getElementById('topbar-actions'))
  }, [])

  if (!actions || !slot) return null
  return createPortal(actions, slot)
}
