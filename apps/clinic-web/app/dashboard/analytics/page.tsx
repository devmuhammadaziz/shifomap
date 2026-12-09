'use client'

import { useLanguage } from '@/contexts/language-context'
import { PageHeader } from '@/components/page-header'
import { Reveal } from '@/components/motion/page-motion'
import { StatsTab } from './stats-tab'

export default function AnalyticsPage() {
  const { t } = useLanguage()

  return (
    <div className="w-full space-y-5">
      <PageHeader title={t.analytics.title} subtitle={t.analytics.subtitle} />
      <Reveal variant="soft">
        <StatsTab />
      </Reveal>
    </div>
  )
}
