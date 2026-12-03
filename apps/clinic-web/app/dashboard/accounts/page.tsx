'use client'

import { useSearchParams, useRouter } from 'next/navigation'
import { useLanguage } from '@/contexts/language-context'
import { useCallback, useMemo } from 'react'
import { PageHeader } from '@/components/page-header'
import { Reveal } from '@/components/motion/page-motion'
import { AdminsTab } from './admins-tab'
import { DoctorsTab } from './doctors-tab'
import { cn } from '@/lib/utils'

const SECTIONS = ['admins', 'doctors'] as const
type SectionId = (typeof SECTIONS)[number]

function isValidSection(tab: string | null): tab is SectionId {
  return tab === 'admins' || tab === 'doctors'
}

export default function AccountsPage() {
  const searchParams = useSearchParams()
  const router = useRouter()
  const { t } = useLanguage()

  const active = useMemo(() => {
    const tab = searchParams.get('tab')
    return isValidSection(tab) ? tab : 'admins'
  }, [searchParams])

  const go = useCallback(
    (id: SectionId) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set('tab', id)
      router.push(`/dashboard/accounts?${params.toString()}`)
    },
    [router, searchParams]
  )

  const pills: { id: SectionId; label: string }[] = useMemo(
    () => [
      { id: 'admins', label: t.accounts.admins },
      { id: 'doctors', label: t.accounts.doctors },
    ],
    [t]
  )

  return (
    <div className="w-full space-y-5">
      <PageHeader title={t.accounts.title} subtitle={t.accounts.subtitle} />

      <Reveal variant="soft">
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100/80 p-0.5">
          {pills.map((pill) => {
            const isActive = active === pill.id
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => go(pill.id)}
                className={cn(
                  'rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors',
                  isActive
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-500 hover:text-slate-800'
                )}
              >
                {pill.label}
              </button>
            )
          })}
        </div>
      </Reveal>

      <Reveal delay={60} key={active}>
        {active === 'admins' ? <AdminsTab /> : <DoctorsTab />}
      </Reveal>
    </div>
  )
}
