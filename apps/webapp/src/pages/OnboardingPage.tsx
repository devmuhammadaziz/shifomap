import { useNavigate } from 'react-router-dom'
import { Onboarding, type OnboardingSlide } from '@/components/onboarding'
import { useAuthStore } from '@/store/auth-store'

const SLIDES: OnboardingSlide[] = [
  {
    variant: 'cross',
    headline: 'Yaqin klinikalar va\nshifokorlar bir joyda',
  },
  {
    variant: 'calendar',
    headline: 'Navbatsiz, bir necha\ndaqiqada bron qiling',
  },
  {
    variant: 'sparkle',
    headline: 'AI Doktor va dori\neslatmalari doim\nyoningizda',
  },
]

export function OnboardingPage() {
  const mark = useAuthStore((s) => s.markOnboarding)
  const navigate = useNavigate()
  const lang = useAuthStore((s) => s.language) || 'uz'

  const finish = () => {
    mark()
    navigate('/agreements', { replace: true })
  }

  return (
    <Onboarding
      slides={SLIDES}
      onFinish={finish}
      onSkip={finish}
      finishLabel={lang === 'ru' ? 'Начать' : 'Boshlash'}
      skipLabel={lang === 'ru' ? 'Пропустить' : 'Oʻtkazib yuborish'}
    />
  )
}
