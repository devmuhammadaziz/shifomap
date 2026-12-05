import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft2,
  Man,
  Woman,
  User,
  Cake,
  Location,
  Call,
  TickCircle,
} from 'iconsax-react'
import { Avatar, Button, Input } from '@/components/ui'
import { updateMe } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'
import { cn } from '@/lib/cn'

function haptic() {
  try {
    window.Telegram?.WebApp?.HapticFeedback?.impactOccurred?.('light')
  } catch {
    /* ignore */
  }
}

export function EditProfilePage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const patient = useAuthStore((s) => s.patient)
  const setPatient = useAuthStore((s) => s.setPatient)
  const navigate = useNavigate()

  const [fullName, setFullName] = useState(patient?.fullName || '')
  const [age, setAge] = useState(patient?.age != null ? String(patient.age) : '')
  const [gender, setGender] = useState<'male' | 'female'>(patient?.gender || 'male')
  const [city, setCity] = useState(patient?.location?.city || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [ageError, setAgeError] = useState('')

  const copy = useMemo(
    () =>
      lang === 'ru'
        ? {
            title: 'Редактировать профиль',
            name: 'Имя',
            namePh: 'Ваше имя',
            age: 'Возраст',
            agePh: 'Например, 28',
            gender: 'Пол',
            city: 'Город',
            cityPh: 'Ташкент',
            phone: 'Телефон',
            save: 'Сохранить',
            saving: 'Сохранение…',
            ageInvalid: 'Введите возраст от 1 до 120',
            nameRequired: 'Имя обязательно',
            fail: 'Не удалось сохранить. Попробуйте ещё раз.',
          }
        : {
            title: 'Profilni tahrirlash',
            name: 'Ism',
            namePh: 'Toʻliq ismingiz',
            age: 'Yosh',
            agePh: 'Masalan, 28',
            gender: 'Jins',
            city: 'Shahar',
            cityPh: 'Toshkent',
            phone: 'Telefon',
            save: 'Saqlash',
            saving: 'Saqlanmoqda…',
            ageInvalid: 'Yoshni 1–120 oraligʻida kiriting',
            nameRequired: 'Ism majburiy',
            fail: 'Saqlab boʻlmadi. Qayta urinib koʻring.',
          },
    [lang]
  )

  const phone = patient?.contacts?.phone || ''

  const onSave = async () => {
    setError('')
    setAgeError('')
    const name = fullName.trim()
    if (!name) {
      setError(copy.nameRequired)
      return
    }
    let ageNum: number | null = null
    if (age.trim()) {
      ageNum = Number(age.trim())
      if (!Number.isFinite(ageNum) || ageNum < 1 || ageNum > 120) {
        setAgeError(copy.ageInvalid)
        return
      }
    }

    setBusy(true)
    try {
      const updated = await updateMe({
        fullName: name,
        gender,
        age: ageNum,
        location: { city: city.trim() },
      })
      setPatient(updated)
      haptic()
      navigate(-1)
    } catch {
      setError(copy.fail)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="mx-auto flex min-h-dvh w-full max-w-lg flex-col bg-[color:var(--canvas)]"
      style={{ paddingBottom: 'max(24px, env(safe-area-inset-bottom))' }}
    >
      <header
        className="flex items-center gap-3 px-5 pb-2"
        style={{ paddingTop: 'max(28px, calc(16px + env(safe-area-inset-top)))' }}
      >
        <button
          type="button"
          aria-label="Orqaga"
          onClick={() => {
            haptic()
            navigate(-1)
          }}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] bg-transparent transition active:scale-94 active:bg-[color:var(--blue)] active:text-white sy-ring"
        >
          <ArrowLeft2 size={18} color="currentColor" variant="Linear" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-h1 text-[color:var(--ink)]">{copy.title}</h1>
      </header>

      <div className="flex flex-1 flex-col px-5 pt-4">
        <div className="mb-6 flex flex-col items-center">
          <Avatar name={fullName.trim() || 'U'} src={patient?.avatarUrl} size={64} />
          <p className="mt-3 text-[15px] font-semibold text-[color:var(--ink)]">
            {fullName.trim() || '—'}
          </p>
          {phone ? (
            <p className="mt-1 flex items-center gap-1 text-[13px] font-medium text-[color:var(--ink-3)]">
              <Call size={14} color="currentColor" variant="Linear" />
              {phone}
            </p>
          ) : null}
        </div>

        <div className="space-y-4 rounded-[28px] border border-[color:var(--line)] bg-[color:var(--card)] p-4 shadow-[var(--shadow-card)]">
          <Input
            label={copy.name}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder={copy.namePh}
            autoComplete="name"
            leftIcon={<User size={18} color="var(--ink-3)" variant="Linear" />}
            error={error && !fullName.trim() ? error : undefined}
          />

          <Input
            label={copy.age}
            value={age}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, '').slice(0, 3)
              setAge(v)
              setAgeError('')
            }}
            placeholder={copy.agePh}
            inputMode="numeric"
            leftIcon={<Cake size={18} color="var(--ink-3)" variant="Linear" />}
            error={ageError || undefined}
          />

          <div>
            <p className="mb-2 text-[13px] font-semibold text-text-2">{copy.gender}</p>
            <div className="grid grid-cols-2 gap-3">
              {(
                [
                  { id: 'male' as const, label: t(lang, 'male'), Icon: Man },
                  { id: 'female' as const, label: t(lang, 'female'), Icon: Woman },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = gender === id
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      haptic()
                      setGender(id)
                    }}
                    className={cn(
                      'flex min-h-[88px] flex-col items-center justify-center gap-2 rounded-[20px] border-[1.5px] px-3 py-4 transition active:scale-[0.98] sy-ring',
                      active
                        ? 'border-[color:var(--blue)] bg-[color:var(--brand-50)] text-[color:var(--blue)] shadow-[0_0_0_3px_rgba(37,99,235,0.12)]'
                        : 'border-[color:var(--line)] bg-[color:var(--canvas)] text-[color:var(--ink-2)]'
                    )}
                  >
                    <span
                      className={cn(
                        'flex h-11 w-11 items-center justify-center rounded-full',
                        active ? 'bg-[color:var(--blue)] text-white' : 'bg-[color:var(--card)]'
                      )}
                    >
                      <Icon
                        size={22}
                        color={active ? '#fff' : 'var(--ink-2)'}
                        variant={active ? 'Bold' : 'Linear'}
                      />
                    </span>
                    <span className="flex items-center gap-1 text-[14px] font-semibold">
                      {label}
                      {active ? (
                        <TickCircle size={16} color="var(--blue)" variant="Bold" />
                      ) : null}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <Input
            label={copy.city}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder={copy.cityPh}
            autoComplete="address-level2"
            leftIcon={<Location size={18} color="var(--ink-3)" variant="Linear" />}
          />
        </div>

        {error && fullName.trim() ? (
          <p className="mt-3 text-center text-[13px] font-medium text-[color:var(--err)]">{error}</p>
        ) : null}

        <div className="mt-auto pt-6">
          <Button
            size="lg"
            className="w-full"
            loading={busy}
            disabled={busy || !fullName.trim()}
            onClick={() => void onSave()}
          >
            {busy ? copy.saving : copy.save}
          </Button>
        </div>
      </div>
    </div>
  )
}
