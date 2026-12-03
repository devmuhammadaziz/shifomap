'use client'

import { useLanguage } from '@/contexts/language-context'
import { PageHeader } from '@/components/page-header'
import { Briefcase } from '@/components/icons'

export default function MyServicesPage() {
  const { t } = useLanguage()

  return (
    <div className="space-y-6">
      <PageHeader title={t.sidebar.myServices} subtitle={t.dashboard.patientsComingSoon} />
      <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-white p-8 shadow-sm">
        <Briefcase className="mb-3 h-12 w-12 text-slate-400" />
        <p className="max-w-md text-center text-sm text-muted-foreground">{t.dashboard.patientsComingSoon}</p>
      </div>
    </div>
  )
}
