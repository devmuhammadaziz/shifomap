'use client'

import { useLanguage } from '@/contexts/language-context'
import { useAuthStore } from '@/store/auth-store'
import { PageHeader } from '@/components/page-header'
import { DoctorSettingsTabs } from './doctor-settings-tabs'
import { ClinicFeatureSettings } from './clinic-feature-settings'

export default function SettingsPage() {
  const { t } = useLanguage()
  const user = useAuthStore((s) => s.user)
  const isDoctor = (user as { role?: string })?.role === 'doctor'

  const title = isDoctor ? t.doctorSettings?.title ?? t.dashboard.settingsTitle : t.dashboard.settingsTitle
  const subtitle = isDoctor ? t.doctorSettings?.subtitle ?? t.dashboard.settingsSubtitle : t.dashboard.settingsSubtitle

  return (
    <div className="space-y-6">
      <PageHeader title={title} subtitle={subtitle} />

      {isDoctor ? <DoctorSettingsTabs /> : <ClinicFeatureSettings />}
    </div>
  )
}

