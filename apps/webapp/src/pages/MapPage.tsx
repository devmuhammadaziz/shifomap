import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import maplibregl, { type Map as MlMap, type Marker } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import {
  ArrowLeft2,
  ArrowRight2,
  Hospital,
  Location,
  Routing2,
  SearchNormal1,
  Shop,
} from 'iconsax-react'
import { api, getPublicClinics } from '@/lib/api'
import { cn } from '@/lib/cn'

/** Same free tiles the mobile app uses. */
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty'
const TASHKENT = { lat: 41.311081, lng: 69.240562 }

type Entity = 'clinic' | 'pharmacy'

type Place = {
  id: string
  /** clinic id for navigation (clinics only) */
  clinicId?: string
  title: string
  subtitle: string
  lat: number
  lng: number
  photo?: string | null
  distanceM?: number
}

type PharmacyItem = {
  id: string
  name: string
  city: string
  street: string
  lat: number
  lng: number
  photoUrl: string | null
  distanceM: number
}

function clinicsToPlaces(list: any[]): Place[] {
  const out: Place[] = []
  for (const c of list || []) {
    const cid = String(c?.id ?? c?._id ?? '')
    for (const b of c?.branches || []) {
      const lat = Number(b?.address?.geo?.lat)
      const lng = Number(b?.address?.geo?.lng)
      if (!cid || !Number.isFinite(lat) || !Number.isFinite(lng) || (!lat && !lng)) continue
      out.push({
        id: `${cid}:${b?.id ?? b?._id ?? b?.name}`,
        clinicId: cid,
        title: c?.clinicDisplayName || c?.name || 'Klinika',
        subtitle: [b?.name, b?.address?.street].filter(Boolean).join(' · '),
        lat,
        lng,
        photo: c?.coverUrl || c?.logoUrl || null,
      })
    }
  }
  return out
}

function fmtDistance(m?: number) {
  if (m == null || !Number.isFinite(m)) return ''
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`
}

function getPosition(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { timeout: 6000, maximumAge: 300000 }
    )
  })
}

function markerEl(entity: Entity, active: boolean) {
  const el = document.createElement('div')
  el.style.cssText = `display:flex;flex-direction:column;align-items:center;cursor:pointer;transform-origin:bottom center;transition:transform .15s;${active ? 'transform:scale(1.2);z-index:5;' : ''}`
  const img = document.createElement('img')
  img.src = entity === 'clinic' ? '/images/map-marker-clinic.webp' : '/images/map-marker-pharmacy.webp'
  img.alt = ''
  img.style.cssText = 'width:44px;height:44px;object-fit:contain;filter:drop-shadow(0 6px 8px rgba(7,24,51,.35));margin-bottom:-6px'
  const dot = document.createElement('div')
  dot.style.cssText = `width:12px;height:12px;border-radius:999px;border:2px solid #fff;background:${entity === 'clinic' ? '#F97316' : '#10B981'};box-shadow:0 1px 3px rgba(0,0,0,.3)`
  el.append(img, dot)
  return el
}

export function MapPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const entity: Entity = params.get('type') === 'pharmacy' ? 'pharmacy' : 'clinic'
  const mapNode = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MlMap | null>(null)
  const markersRef = useRef<Marker[]>([])
  const [ready, setReady] = useState(false)
  const [clinics, setClinics] = useState<Place[]>([])
  const [pharmacies, setPharmacies] = useState<Place[]>([])
  const [loading, setLoading] = useState({ clinic: true, pharmacy: true })
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null)
  const [q, setQ] = useState('')
  const [activeId, setActiveId] = useState<string | null>(null)

  // Data
  useEffect(() => {
    let alive = true
    getPublicClinics({ limit: 100 })
      .then((d: any) => alive && setClinics(clinicsToPlaces(Array.isArray(d) ? d : d?.items || [])))
      .catch(() => alive && setClinics([]))
      .finally(() => alive && setLoading((l) => ({ ...l, clinic: false })))
    ;(async () => {
      const pos = await getPosition()
      if (!alive) return
      setMe(pos)
      const at = pos ?? TASHKENT
      try {
        const { data } = await api.get<{ success: boolean; data: { items: PharmacyItem[] } }>('/pharmacies/public', {
          params: { lat: at.lat, lng: at.lng, limit: 30 },
        })
        if (!alive) return
        setPharmacies(
          (data?.data?.items || []).map((p) => ({
            id: p.id,
            title: p.name,
            subtitle: [p.city, p.street].filter(Boolean).join(', '),
            lat: p.lat,
            lng: p.lng,
            photo: p.photoUrl,
            distanceM: pos ? p.distanceM : undefined,
          }))
        )
      } catch {
        if (alive) setPharmacies([])
      } finally {
        if (alive) setLoading((l) => ({ ...l, pharmacy: false }))
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  // Map instance
  useEffect(() => {
    if (!mapNode.current) return
    const map = new maplibregl.Map({
      container: mapNode.current,
      style: MAP_STYLE,
      center: [TASHKENT.lng, TASHKENT.lat],
      zoom: 11,
      attributionControl: { compact: true },
    })
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left')
    map.on('load', () => setReady(true))
    mapRef.current = map
    return () => {
      markersRef.current.forEach((m) => m.remove())
      markersRef.current = []
      map.remove()
      mapRef.current = null
    }
  }, [])

  const places = entity === 'clinic' ? clinics : pharmacies
  const filtered = useMemo(() => {
    const n = q.trim().toLowerCase()
    if (!n) return places
    return places.filter((p) => `${p.title} ${p.subtitle}`.toLowerCase().includes(n))
  }, [places, q])

  // Markers
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready) return
    markersRef.current.forEach((m) => m.remove())
    markersRef.current = filtered.map((p) => {
      const el = markerEl(entity, p.id === activeId)
      el.addEventListener('click', (e) => {
        e.stopPropagation()
        setActiveId(p.id)
        document.getElementById(`place-${p.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
      })
      return new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([p.lng, p.lat]).addTo(map)
    })
    if (me) {
      const dot = document.createElement('div')
      dot.style.cssText =
        'width:16px;height:16px;border-radius:999px;background:#0A4FD4;border:3px solid #fff;box-shadow:0 0 0 6px rgba(10,79,212,.2)'
      markersRef.current.push(new maplibregl.Marker({ element: dot }).setLngLat([me.lng, me.lat]).addTo(map))
    }
  }, [filtered, entity, activeId, ready, me])

  // Fit to results when tab/data changes
  useEffect(() => {
    const map = mapRef.current
    if (!map || !ready || filtered.length === 0) return
    if (filtered.length === 1) {
      map.easeTo({ center: [filtered[0].lng, filtered[0].lat], zoom: 14 })
      return
    }
    const b = new maplibregl.LngLatBounds()
    filtered.forEach((p) => b.extend([p.lng, p.lat]))
    map.fitBounds(b, { padding: { top: 70, bottom: 30, left: 40, right: 40 }, maxZoom: 14, duration: 500 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entity, ready, filtered.length])

  const focus = (p: Place) => {
    setActiveId(p.id)
    mapRef.current?.flyTo({ center: [p.lng, p.lat], zoom: 15, speed: 1.4 })
  }

  const openRoute = (p: Place) => {
    const url = `https://yandex.uz/maps/?rtext=~${p.lat},${p.lng}&rtt=auto`
    const tg = (window as any).Telegram?.WebApp
    if (tg?.openLink) tg.openLink(url)
    else window.open(url, '_blank', 'noopener')
  }

  const setEntity = (e: Entity) => {
    setActiveId(null)
    setQ('')
    setParams(e === 'pharmacy' ? { type: 'pharmacy' } : {}, { replace: true })
  }

  const isLoading = loading[entity]

  return (
    <div className="flex h-dvh flex-col bg-[color:var(--canvas)]">
      <header
        className="flex h-14 shrink-0 items-center gap-3 px-4"
        style={{ paddingTop: 'var(--safe-top)' }}
      >
        <button
          type="button"
          aria-label="Orqaga"
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--card)] transition active:scale-95 sy-ring"
        >
          <ArrowLeft2 size={18} color="var(--ink)" variant="Linear" />
        </button>
        <h1 className="flex-1 text-[20px] font-extrabold tracking-[-0.02em] text-[color:var(--ink)]">Xarita</h1>
      </header>

      {/* Tabs */}
      <div className="shrink-0 px-4 pb-2">
        <div className="flex rounded-[16px] bg-[color:var(--card)] p-1 shadow-[var(--shadow-card)]">
          {(
            [
              ['clinic', 'Klinika', Hospital],
              ['pharmacy', 'Apteka', Shop],
            ] as const
          ).map(([key, label, Icon]) => {
            const on = entity === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => setEntity(key)}
                className={cn(
                  'flex h-11 flex-1 items-center justify-center gap-2 rounded-[12px] text-[14px] font-bold transition',
                  on
                    ? key === 'clinic'
                      ? 'bg-[linear-gradient(135deg,#0EA5E9,#0A4FD4)] text-white shadow-[0_8px_16px_-8px_#0A4FD4]'
                      : 'bg-[linear-gradient(135deg,#34D399,#059669)] text-white shadow-[0_8px_16px_-8px_#059669]'
                    : 'text-[color:var(--ink-2)]'
                )}
              >
                <Icon size={18} color={on ? '#fff' : 'var(--ink-2)'} variant={on ? 'Bold' : 'Linear'} />
                {label}
              </button>
            )
          })}
        </div>
        <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-[color:var(--card)] px-3 py-1.5 text-[12px] font-semibold text-[color:var(--ink-2)] ring-1 ring-[color:var(--line)]">
          <Location size={14} color="var(--blue)" variant="Bold" />
          {isLoading ? 'Yuklanmoqda…' : `${filtered.length} joy`}
          {entity === 'pharmacy' && !isLoading ? (
            <span className="text-[color:var(--ink-3)]">· {me ? 'sizga yaqin' : 'Toshkent markazi'}</span>
          ) : null}
        </div>
      </div>

      {/* Map */}
      <div className="relative h-[42dvh] shrink-0 overflow-hidden border-y border-[color:var(--line)]">
        <div ref={mapNode} className="h-full w-full" />
      </div>

      {/* List */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-3">
        <label className="relative mb-3 block">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2">
            <SearchNormal1 size={18} color="var(--ink-3)" variant="Linear" />
          </span>
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={entity === 'clinic' ? 'Klinika qidirish…' : 'Apteka qidirish…'}
            className="h-12 w-full rounded-full border-0 bg-[color:var(--card)] pl-11 pr-4 text-[15px] font-medium text-[color:var(--ink)] outline-none ring-1 ring-[color:var(--line)] placeholder:text-[color:var(--ink-3)] focus:ring-4 focus:ring-[rgba(10,79,212,0.15)]"
          />
        </label>

        {!isLoading && filtered.length === 0 ? (
          <div className="rounded-[20px] bg-[color:var(--card)] px-4 py-8 text-center ring-1 ring-[color:var(--line)]">
            <p className="text-[14px] font-semibold text-[color:var(--ink)]">
              {entity === 'clinic' ? 'Klinika topilmadi' : 'Yaqin atrofda apteka topilmadi'}
            </p>
            <p className="mt-1 text-[12px] font-medium text-[color:var(--ink-3)]">Qidiruvni o‘zgartirib ko‘ring</p>
          </div>
        ) : null}

        <div className="space-y-2.5">
          {filtered.map((p) => {
            const active = p.id === activeId
            const clinic = entity === 'clinic'
            return (
              <div
                key={p.id}
                id={`place-${p.id}`}
                className={cn(
                  'rounded-[18px] bg-[color:var(--card)] p-3 shadow-[var(--shadow-card)] ring-1 transition',
                  active ? 'ring-2 ring-[color:var(--blue)]' : 'ring-[color:var(--line)]'
                )}
              >
                <button type="button" onClick={() => focus(p)} className="flex w-full items-center gap-3 text-left">
                  <span
                    className={cn(
                      'flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-[14px]',
                      clinic ? 'bg-[linear-gradient(135deg,#0EA5E9,#0A4FD4)]' : 'bg-[linear-gradient(135deg,#34D399,#059669)]'
                    )}
                  >
                    {p.photo ? (
                      <img src={p.photo} alt="" className="h-full w-full object-cover" />
                    ) : clinic ? (
                      <Hospital size={22} color="#fff" variant="Bold" />
                    ) : (
                      <Shop size={22} color="#fff" variant="Bold" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold text-[color:var(--ink)]">{p.title}</span>
                    <span className="block truncate text-[12.5px] font-medium text-[color:var(--ink-2)]">
                      {p.subtitle || (clinic ? 'Klinika' : 'Apteka')}
                    </span>
                  </span>
                  {p.distanceM != null ? (
                    <span className="shrink-0 rounded-full bg-[color:var(--brand-50)] px-2 py-1 text-[11px] font-bold text-[color:var(--blue)]">
                      {fmtDistance(p.distanceM)}
                    </span>
                  ) : null}
                </button>
                {active ? (
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => openRoute(p)}
                      className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-full bg-[color:var(--brand-50)] text-[13px] font-bold text-[color:var(--blue)] active:scale-95"
                    >
                      <Routing2 size={16} color="var(--blue)" variant="Bold" /> Yo‘l ko‘rsatish
                    </button>
                    {clinic && p.clinicId ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/clinic/${p.clinicId}`)}
                        className="flex h-10 flex-1 items-center justify-center gap-1 rounded-full bg-[color:var(--blue)] text-[13px] font-bold text-white active:scale-95"
                      >
                        Batafsil <ArrowRight2 size={14} color="#fff" variant="Linear" />
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
