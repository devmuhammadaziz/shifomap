/** Open a point in Yandex Maps — native app if installed, else browser. */

export type YandexMapsTarget = {
  lat?: number | null
  lng?: number | null
  /** Place name / address when coords are missing */
  label?: string
}

function hasCoords(lat?: number | null, lng?: number | null): lat is number {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng)
  )
}

export function yandexMapsUrls(target: YandexMapsTarget): { app: string; web: string } {
  const { lat, lng, label } = target
  const text = (label || '').trim()

  if (hasCoords(lat, lng)) {
    // Yandex uses lon,lat order in pt=
    return {
      app: `yandexmaps://maps.yandex.ru/?pt=${lng},${lat}&z=16&l=map`,
      web: `https://yandex.uz/maps/?pt=${lng},${lat}&z=16&l=map`,
    }
  }

  const q = encodeURIComponent(text || 'klinika')
  return {
    app: `yandexmaps://maps.yandex.ru/?text=${q}`,
    web: `https://yandex.uz/maps/?text=${q}`,
  }
}

function openExternal(url: string) {
  const tg = window.Telegram?.WebApp
  if (typeof tg?.openLink === 'function') {
    tg.openLink(url)
    return
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}

/**
 * Prefer Yandex Maps app via URL scheme; if the page stays visible
 * (app missing / blocked), open the web map in browser.
 */
export function openYandexMaps(target: YandexMapsTarget) {
  const { app, web } = yandexMapsUrls(target)
  let leftPage = false

  const markLeft = () => {
    leftPage = true
  }

  document.addEventListener('visibilitychange', markLeft)
  window.addEventListener('pagehide', markLeft)
  window.addEventListener('blur', markLeft)

  try {
    // Hidden iframe is gentler than location.href inside Telegram WebView
    const iframe = document.createElement('iframe')
    iframe.style.display = 'none'
    iframe.src = app
    document.body.appendChild(iframe)
    window.setTimeout(() => {
      try {
        document.body.removeChild(iframe)
      } catch {
        /* ignore */
      }
    }, 1500)
  } catch {
    openExternal(web)
    return
  }

  // Also poke the scheme directly (some WebViews ignore iframe)
  try {
    const a = document.createElement('a')
    a.href = app
    a.rel = 'noopener'
    a.style.display = 'none'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  } catch {
    /* ignore */
  }

  window.setTimeout(() => {
    document.removeEventListener('visibilitychange', markLeft)
    window.removeEventListener('pagehide', markLeft)
    window.removeEventListener('blur', markLeft)
    if (!leftPage && !document.hidden) openExternal(web)
  }, 850)
}
