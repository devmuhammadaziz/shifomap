'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/page-header'
import { useLanguage } from '@/contexts/language-context'

export default function ReportsPage() {
  const { t } = useLanguage()

  return (
    <div className="space-y-6">
      <PageHeader title={t.dashboard.reportsTitle} subtitle={t.dashboard.reportsSubtitle} />

      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-sm font-semibold">{t.dashboard.clinicReports}</CardTitle>
          <CardDescription className="text-xs">{t.dashboard.clinicReportsDesc}</CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">
            {t.dashboard.reportsComingSoon}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

