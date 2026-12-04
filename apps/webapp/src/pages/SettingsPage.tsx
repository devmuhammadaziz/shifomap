import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button, Card, PageHeader } from '@/components/ui'
import { useAuthStore } from '@/store/auth-store'
import { useThemeStore } from '@/store/theme-store'
import { t, type Lang } from '@/lib/i18n'
import { cn } from '@/lib/cn'

type Section = 'language' | 'theme' | 'support'

export function SettingsPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const setLanguage = useAuthStore((s) => s.setLanguage)
  const logout = useAuthStore((s) => s.logout)
  const theme = useThemeStore((s) => s.theme)
  const setTheme = useThemeStore((s) => s.setTheme)
  const navigate = useNavigate()
  const [section, setSection] = useState<Section>('language')
  const [dirty, setDirty] = useState(false)
  const [draftLang, setDraftLang] = useState<Lang>(lang)
  const [draftTheme, setDraftTheme] = useState(theme)

  useEffect(() => {
    setDraftLang(lang)
    setDraftTheme(theme)
  }, [lang, theme])

  const save = () => {
    setLanguage(draftLang)
    setTheme(draftTheme)
    document.documentElement.classList.toggle('dark', draftTheme === 'dark')
    setDirty(false)
  }

  return (
    <div className="pb-24">
      <PageHeader title={t(lang, 'settings')} onBack={() => navigate(-1)} />

      <div className="flex gap-4 px-5 pt-2">
        <nav className="hidden w-40 shrink-0 flex-col gap-1 sm:flex">
          {(
            [
              ['language', t(lang, 'languageTitle')],
              ['theme', lang === 'ru' ? 'Тема' : 'Mavzu'],
              ['support', 'Support'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={cn(
                'h-11 rounded-[14px] px-3 text-left text-[14px] font-semibold transition sy-ring',
                section === id
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-text-2 hover:bg-surface-muted'
              )}
            >
              {label}
            </button>
          ))}
        </nav>

        <div className="min-w-0 flex-1 space-y-4">
          <div className="flex gap-2 overflow-x-auto sm:hidden">
            {(
              [
                ['language', "O'ZB/RUS"],
                ['theme', lang === 'ru' ? 'Тема' : 'Mavzu'],
                ['support', 'Support'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={cn(
                  'h-9 shrink-0 rounded-full px-3 text-[13px] font-bold',
                  section === id ? 'bg-grad-brand text-white' : 'bg-surface-muted text-text-2'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {section === 'language' ? (
            <Card>
              <h2 className="text-h3 text-text-1">{t(lang, 'languageTitle')}</h2>
              <div className="mt-3 flex gap-2">
                {(['uz', 'ru'] as Lang[]).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => {
                      setDraftLang(l)
                      setDirty(true)
                    }}
                    className={cn(
                      'h-11 flex-1 rounded-[14px] text-[14px] font-bold transition sy-ring',
                      draftLang === l
                        ? 'bg-grad-brand text-white shadow-[var(--shadow-cta)]'
                        : 'bg-surface-muted text-text-2'
                    )}
                  >
                    {l === 'uz' ? "O'zbekcha" : 'Русский'}
                  </button>
                ))}
              </div>
            </Card>
          ) : null}

          {section === 'theme' ? (
            <Card>
              <h2 className="text-h3 text-text-1">{lang === 'ru' ? 'Тема' : 'Mavzu'}</h2>
              <div className="mt-3 flex gap-2">
                {(['light', 'dark'] as const).map((th) => (
                  <button
                    key={th}
                    type="button"
                    onClick={() => {
                      setDraftTheme(th)
                      setDirty(true)
                    }}
                    className={cn(
                      'h-11 flex-1 rounded-[14px] text-[14px] font-bold transition sy-ring',
                      draftTheme === th
                        ? 'bg-grad-brand text-white shadow-[var(--shadow-cta)]'
                        : 'bg-surface-muted text-text-2'
                    )}
                  >
                    {th === 'light' ? (lang === 'ru' ? 'Светлая' : 'Yorug‘') : lang === 'ru' ? 'Тёмная' : 'Qorong‘u'}
                  </button>
                ))}
              </div>
            </Card>
          ) : null}

          {section === 'support' ? (
            <Card className="space-y-3">
              <h2 className="text-h3 text-text-1">Support</h2>
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => window.open('https://t.me/shifoyol_admin', '_blank')}
              >
                Telegram support
              </Button>
              <Button
                variant="danger"
                className="w-full"
                onClick={() => {
                  logout()
                  navigate('/language', { replace: true })
                }}
              >
                {lang === 'ru' ? 'Выйти' : 'Chiqish'}
              </Button>
            </Card>
          ) : null}
        </div>
      </div>

      {dirty ? (
        <div
          className="fixed inset-x-0 bottom-0 z-40 border-t border-[color:var(--border-soft)] bg-[color:var(--surface-glass)] px-5 py-3 backdrop-blur-xl"
          style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}
        >
          <Button className="w-full" onClick={save}>
            Saqlash
          </Button>
        </div>
      ) : null}
    </div>
  )
}
