import { MapPage } from '@/pages/MapPage'
import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, Outlet, useLocation } from 'react-router-dom'
import { BootGate } from '@/pages/BootGate'
import { LanguagePage } from '@/pages/LanguagePage'
import { OnboardingPage } from '@/pages/OnboardingPage'
import { AgreementsPage } from '@/pages/AgreementsPage'
import { PatientShell, InnerShell } from '@/components/shell'
import { HomePage } from '@/pages/HomePage'
import { FeedPage } from '@/pages/FeedPage'
import { AppointmentsPage } from '@/pages/AppointmentsPage'
import { ProfilePage } from '@/pages/ProfilePage'
import { ClinicsPage } from '@/pages/ClinicsPage'
import { ClinicDetailPage } from '@/pages/ClinicDetailPage'
import { ClinicServicesPage } from '@/pages/ClinicServicesPage'
import { ServicesPage } from '@/pages/ServicesPage'
import { ServiceDetailPage } from '@/pages/ServiceDetailPage'
import { BranchDetailPage } from '@/pages/BranchDetailPage'
import { DoctorSearchPage } from '@/pages/DoctorSearchPage'
import { DoctorsBySpecialtyPage } from '@/pages/DoctorsBySpecialtyPage'
import { DoctorDetailPage } from '@/pages/DoctorDetailPage'
import { BookPage } from '@/pages/BookPage'
import { BookDoctorPage } from '@/pages/BookDoctorPage'
import { HomeVisitPage } from '@/pages/HomeVisitPage'
import { AppointmentDetailPage } from '@/pages/AppointmentDetailPage'
import { EditProfilePage } from '@/pages/EditProfilePage'
import { SettingsPage } from '@/pages/SettingsPage'
import { PostDetailPage } from '@/pages/PostDetailPage'
import { StoriesViewerPage } from '@/pages/StoriesViewerPage'
import { AiChatPage } from '@/pages/AiChatPage'
import { AiAnalyzePage } from '@/pages/AiAnalyzePage'
import { PillReminderPage } from '@/pages/PillReminderPage'
import { MedicalHistoryPage } from '@/pages/MedicalHistoryPage'
import { MedicalHistoryEditPage } from '@/pages/MedicalHistoryEditPage'
import { ChatListPage, ChatThreadPage } from '@/pages/ChatPages'
import { PrescriptionPage } from '@/pages/MiscPages'
import { FirstAidIndexPage, FirstAidDetailPage } from '@/pages/FirstAidPages'
import { HealthTestPage } from '@/pages/HealthTestPage'
import { NotificationsPage } from '@/pages/NotificationsPage'
import { LoyaltyPage, LoyaltyQrPage } from '@/pages/LoyaltyPages'
import { CashierPage } from '@/pages/CashierPage'

function Authed() {
  return (
    <BootGate>
      <Outlet />
    </BootGate>
  )
}

/** Keep ?tg_login= (and hash) when sending users to the app shell. */
function RedirectHome() {
  const loc = useLocation()
  return <Navigate to={`/app/home${loc.search}${loc.hash}`} replace />
}

/** Always open a new route at the top (home scroll must not carry over). */
function ScrollToTop() {
  const { pathname, search } = useLocation()

  useEffect(() => {
    const reset = () => {
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
      document.documentElement.scrollTop = 0
      document.body.scrollTop = 0
      const root = document.getElementById('root')
      if (root) root.scrollTop = 0
    }
    reset()
    // Layout / images can shift after paint — nudge once more
    const id = window.requestAnimationFrame(reset)
    return () => window.cancelAnimationFrame(id)
  }, [pathname, search])

  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/language" element={<LanguagePage />} />
        {/* Partner cashier screen: PIN-based, no patient session */}
        <Route path="/kassa" element={<CashierPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/agreements" element={<AgreementsPage />} />

        <Route element={<Authed />}>
          {/* Tab shell: greeting header + bottom nav */}
          <Route path="/app" element={<PatientShell />}>
            <Route index element={<Navigate to="home" replace />} />
            <Route path="home" element={<HomePage />} />
            <Route path="feed" element={<FeedPage />} />
            <Route path="appointments" element={<AppointmentsPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>

          {/* Inner shell: detail / booking flows, no bottom nav */}
          <Route element={<InnerShell />}>
            <Route path="/clinics" element={<ClinicsPage />} />
            <Route path="/clinic/:id" element={<ClinicDetailPage />} />
            <Route path="/clinic-services/:id" element={<ClinicServicesPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/service/:id" element={<ServiceDetailPage />} />
            <Route path="/branch/:id" element={<BranchDetailPage />} />
            <Route path="/doctor-search" element={<DoctorSearchPage />} />
            <Route path="/doctors-by-specialty" element={<DoctorsBySpecialtyPage />} />
            <Route path="/doctor/:id" element={<DoctorDetailPage />} />
            <Route path="/book" element={<BookPage />} />
            <Route path="/book-doctor" element={<BookDoctorPage />} />
            <Route path="/home-visit-request" element={<HomeVisitPage />} />
            <Route path="/appointment/:id" element={<AppointmentDetailPage />} />
            <Route path="/edit-profile" element={<EditProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/post/:id" element={<PostDetailPage />} />
            <Route path="/stories-viewer" element={<StoriesViewerPage />} />
            <Route path="/ai-chat" element={<AiChatPage />} />
            <Route path="/ai-analyze" element={<AiAnalyzePage />} />
            <Route path="/pill-reminder" element={<PillReminderPage />} />
            <Route path="/medical-history" element={<MedicalHistoryPage />} />
            <Route path="/medical-history/edit" element={<MedicalHistoryEditPage />} />
            <Route path="/chat" element={<ChatListPage />} />
            <Route path="/chat/:id" element={<ChatThreadPage />} />
            <Route path="/clinics-map" element={<MapPage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/first-aid" element={<FirstAidIndexPage />} />
            <Route path="/first-aid/:slug" element={<FirstAidDetailPage />} />
            <Route path="/health-test" element={<HealthTestPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/loyalty" element={<LoyaltyPage />} />
            <Route path="/loyalty/qr/:type/:id" element={<LoyaltyQrPage />} />
            <Route path="/prescription/:id" element={<PrescriptionPage />} />
          </Route>
        </Route>

        <Route path="/" element={<RedirectHome />} />
        <Route path="*" element={<RedirectHome />} />
      </Routes>
    </BrowserRouter>
  )
}
