'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { PageHeader } from '@/components/page-header'
import { useLanguage } from '@/contexts/language-context'

export default function PatientsPage() {
  const { t } = useLanguage()

  return (
    <div className="space-y-6">
      <PageHeader title={t.dashboard.patientsTitle} subtitle={t.dashboard.patientsSubtitle} />

      <Card className="border-slate-200 shadow-sm">
        <CardHeader className="p-4 pb-2">
          <CardTitle className="text-sm font-semibold">{t.dashboard.patientManagement}</CardTitle>
          <CardDescription className="text-xs">{t.dashboard.patientManagementDesc}</CardDescription>
        </CardHeader>
        <CardContent className="p-4 pt-0">
          <div className="flex h-[280px] items-center justify-center text-sm text-muted-foreground">
            {t.dashboard.patientsComingSoon}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

