import { create } from 'zustand'
import {
  authTelegramWebapp,
  authTelegramLoginCode,
  getMe,
  getApiErrorMessage,
  setAuthToken,
  updateMe,
  type Patient,
} from '@/lib/api'
import type { Lang } from '@/lib/i18n'

const TOKEN_KEY = 'sy_wa_token'
const LANG_KEY = 'sy_wa_lang'
const ONBOARD_KEY = 'sy_wa_onboard'
const AGREE_KEY = 'sy_wa_agree'

type AuthState = {
  token: string | null
  patient: Patient | null
  language: Lang | null
  onboardingSeen: boolean
  agreementsAccepted: boolean
  bootStatus: 'idle' | 'loading' | 'ready' | 'error'
  bootError: string | null
  hydrateLocal: () => void
  boot: () => Promise<void>
  setLanguage: (l: Lang) => void
  markOnboarding: () => void
  markAgreements: () => void
  setPatient: (p: Patient) => void
  logout: () => void
}

function gateKey(suffix: string, patientId?: string) {
  return patientId ? `${suffix}_${patientId}` : suffix
}

/** Prevent React StrictMode double-mount from consuming one-time login codes twice. */
let bootInflight: Promise<void> | null = null

export const useAuthStore = create<AuthState>((set, get) => ({
  token: null,
  patient: null,
  language: null,
  onboardingSeen: false,
  agreementsAccepted: false,
  bootStatus: 'idle',
  bootError: null,

  hydrateLocal() {
    const language = (localStorage.getItem(LANG_KEY) as Lang | null) || null
    set({ language })
  },

  async boot() {
    if (bootInflight) return bootInflight
    bootInflight = doBoot(set, get).finally(() => {
      bootInflight = null
    })
    return bootInflight
  },

  setLanguage(l) {
    localStorage.setItem(LANG_KEY, l)
    set({ language: l })
    const patient = get().patient
    if (patient) {
      void updateMe({ preferences: { language: l } }).catch(() => null)
    }
  },

  markOnboarding() {
    const pid = get().patient?._id
    localStorage.setItem(gateKey(ONBOARD_KEY, pid), '1')
    set({ onboardingSeen: true })
  },

  markAgreements() {
    const pid = get().patient?._id
    localStorage.setItem(gateKey(AGREE_KEY, pid), '1')
    set({ agreementsAccepted: true })
  },

  setPatient(p) {
    set({ patient: p })
  },

  logout() {
    sessionStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem('sy_tg_login')
    setAuthToken(null)
    set({ token: null, patient: null })
    window.Telegram?.WebApp?.close()
  },
}))

async function doBoot(
  set: (partial: Partial<AuthState>) => void,
  get: () => AuthState
) {
    set({ bootStatus: 'loading', bootError: null })
    get().hydrateLocal()

    // Telegram injects WebApp bridge; wait briefly if script races React boot
    let tg = window.Telegram?.WebApp
    for (let i = 0; i < 20 && !tg; i++) {
      await new Promise((r) => setTimeout(r, 50))
      tg = window.Telegram?.WebApp
    }
    try {
      tg?.ready()
      tg?.expand()
    } catch {
      /* ignore */
    }

    let initData = tg?.initData || ''
    for (let i = 0; i < 20 && !initData && tg; i++) {
      await new Promise((r) => setTimeout(r, 50))
      initData = window.Telegram?.WebApp?.initData || ''
    }

    const loginCode =
      new URLSearchParams(window.location.search).get('tg_login') ||
      sessionStorage.getItem('sy_tg_login') ||
      new URLSearchParams(window.location.hash.replace(/^#/, '')).get('tg_login')

    let token = sessionStorage.getItem(TOKEN_KEY)

    const applySession = (session: { token: string; patient: Patient }) => {
      token = session.token
      setAuthToken(token)
      sessionStorage.setItem(TOKEN_KEY, token)
      const pid = session.patient._id
      const langFromPatient =
        session.patient.preferences?.language === 'ru'
          ? 'ru'
          : session.patient.preferences?.language === 'uz'
            ? 'uz'
            : get().language
      if (langFromPatient && !get().language) {
        localStorage.setItem(LANG_KEY, langFromPatient)
      }
      // Drop one-time code from the address bar / session
      if (loginCode) {
        sessionStorage.removeItem('sy_tg_login')
        const url = new URL(window.location.href)
        url.searchParams.delete('tg_login')
        window.history.replaceState({}, '', url.pathname + url.search + url.hash)
      }
      set({
        token,
        patient: session.patient,
        language: (get().language || langFromPatient) as Lang | null,
        onboardingSeen: localStorage.getItem(gateKey(ONBOARD_KEY, pid)) === '1',
        agreementsAccepted: localStorage.getItem(gateKey(AGREE_KEY, pid)) === '1',
        bootStatus: 'ready',
      })
    }

    // Local design preview outside Telegram: dev server only, opt-in via .env.local.
    // Never active in production builds (import.meta.env.DEV is false there).
    if (import.meta.env.DEV && import.meta.env.VITE_DEV_PREVIEW === '1' && !initData && !loginCode) {
      const lang = get().language || 'uz'
      localStorage.setItem(LANG_KEY, lang)
      set({
        token: 'dev-preview',
        patient: {
          _id: 'dev-preview',
          fullName: 'Test Bemor',
          gender: 'female',
          age: 28,
          avatarUrl: '',
          contacts: { phone: '+998900000000', email: null, telegram: null },
          preferences: { language: lang, notificationsEnabled: true },
          location: { city: 'Tashkent' },
        },
        language: lang,
        onboardingSeen: true,
        agreementsAccepted: true,
        bootStatus: 'ready',
      })
      return
    }

    try {
      if (initData) {
        applySession(await authTelegramWebapp(initData))
        return
      }

      if (loginCode) {
        applySession(await authTelegramLoginCode(loginCode))
        return
      }

      if (token) {
        setAuthToken(token)
        const patient = await getMe()
        set({
          token,
          patient,
          onboardingSeen: localStorage.getItem(gateKey(ONBOARD_KEY, patient._id)) === '1',
          agreementsAccepted: localStorage.getItem(gateKey(AGREE_KEY, patient._id)) === '1',
          bootStatus: 'ready',
        })
        return
      }

      const platform = tg?.platform
      const inTelegramShell = Boolean(platform && platform !== 'unknown')
      set({
        bootStatus: 'error',
        bootError: inTelegramShell ? 'open_via_webapp_button' : 'open_in_telegram',
      })
    } catch (e) {
      sessionStorage.removeItem(TOKEN_KEY)
      setAuthToken(null)
      set({
        bootStatus: 'error',
        bootError: getApiErrorMessage(e),
      })
    }
}