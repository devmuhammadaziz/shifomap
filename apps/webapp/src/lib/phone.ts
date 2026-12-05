/** Open the system dialer with the number filled — never auto-call. */

export function normalizePhone(raw: string): string {
  // Keep leading + and digits only
  const cleaned = raw.replace(/[^\d+]/g, '')
  if (!cleaned) return ''
  // Collapse accidental multiple +
  if (cleaned.startsWith('+')) return `+${cleaned.slice(1).replace(/\D/g, '')}`
  return cleaned.replace(/\D/g, '')
}

/** Copy the full phone number (as shown / normalized) to clipboard. */
export async function copyPhoneNumber(raw: string): Promise<boolean> {
  const phone = normalizePhone(raw) || raw.trim()
  if (!phone) return false

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(phone)
      return true
    }
  } catch {
    /* fall through */
  }

  try {
    const ta = document.createElement('textarea')
    ta.value = phone
    ta.setAttribute('readonly', '')
    ta.style.position = 'fixed'
    ta.style.left = '-9999px'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(ta)
    return ok
  } catch {
    return false
  }
}

/**
 * Opens Phone / Dialer with the number pre-filled.
 * User must tap Call themselves — we never trigger ACTION_CALL.
 */
export function openPhoneDialer(raw: string) {
  const phone = normalizePhone(raw)
  if (!phone) return

  const ua = navigator.userAgent || ''
  const isAndroid = /Android/i.test(ua)
  const isIOS = /iPhone|iPad|iPod/i.test(ua)

  // Android: ACTION_DIAL fills the keypad, does not place the call
  if (isAndroid) {
    const intent = `intent://${phone}#Intent;scheme=tel;action=android.intent.action.DIAL;end`
    try {
      window.location.href = intent
      return
    } catch {
      /* fall through */
    }
  }

  // iOS: telprompt: always asks before calling (safer than tel:)
  // Other: tel: opens dialer / confirmation sheet — still user-confirmed
  const href = isIOS ? `telprompt:${phone}` : `tel:${phone}`

  const a = document.createElement('a')
  a.href = href
  a.rel = 'noopener'
  a.style.display = 'none'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}
