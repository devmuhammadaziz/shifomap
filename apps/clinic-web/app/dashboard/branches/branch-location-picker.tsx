'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Button } from '@/components/ui/button'
import { Loader2, Search, MapPin, X } from '@/components/icons'
import { cn } from '@/lib/utils'

const DEFAULT_CENTER: [number, number] = [41.2995, 69.2401]
const DEFAULT_ZOOM = 13

export type PickedLocation = {
  lat: number
  lng: number
  city?: string
  street?: string
  label?: string
}

type NominatimResult = {
  lat: string
  lon: string
  display_name: string
  address?: {
    city?: string
    town?: string
    village?: string
    municipality?: string
    county?: string
    road?: string
    pedestrian?: string
    suburb?: string
    neighbourhood?: string
    house_number?: string
  }
}

interface BranchLocationPickerProps {
  open: boolean
  initialLat: number
  initialLng: number
  onConfirm: (loc: PickedLocation) => void
  onClose: () => void
  labels: {
    title: string
    searchPlaceholder: string
    search: string
    searching: string
    noResults: string
    confirm: string
    cancel: string
    tapHint: string
  }
}

function createPinIcon() {
  return L.divIcon({
    className: 'branch-pick-marker',
    html: `<div style="width:28px;height:28px;background:#1D4ED8;border:3px solid white;border-radius:50%;box-shadow:0 2px 8px rgba(29,78,216,0.45);"></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  })
}

function parseNominatim(result: NominatimResult): PickedLocation {
  const addr = result.address ?? {}
  const city =
    addr.city || addr.town || addr.village || addr.municipality || addr.county || undefined
  const road = addr.road || addr.pedestrian || addr.suburb || addr.neighbourhood || ''
  const street = [road, addr.house_number].filter(Boolean).join(' ') || undefined
  return {
    lat: Number(Number(result.lat).toFixed(6)),
    lng: Number(Number(result.lon).toFixed(6)),
    city,
    street,
    label: result.display_name,
  }
}

export default function BranchLocationPicker({
  open,
  initialLat,
  initialLng,
  onConfirm,
  onClose,
  labels,
}: BranchLocationPickerProps) {
  const mapElRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markerRef = useRef<L.Marker | null>(null)
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [results, setResults] = useState<NominatimResult[]>([])
  const [searchError, setSearchError] = useState('')
  const [draft, setDraft] = useState<PickedLocation>({
    lat: initialLat,
    lng: initialLng,
  })

  const moveMarker = useCallback((lat: number, lng: number, extra?: Partial<PickedLocation>) => {
    const map = mapRef.current
    if (!map) return
    const next = {
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      ...extra,
    }
    setDraft((prev) => ({ ...prev, ...next }))
    if (markerRef.current) {
      markerRef.current.setLatLng([next.lat, next.lng])
    } else {
      markerRef.current = L.marker([next.lat, next.lng], {
        icon: createPinIcon(),
        draggable: true,
      }).addTo(map)
      markerRef.current.on('dragend', () => {
        const pos = markerRef.current?.getLatLng()
        if (!pos) return
        setDraft((prev) => ({
          ...prev,
          lat: Number(pos.lat.toFixed(6)),
          lng: Number(pos.lng.toFixed(6)),
          label: undefined,
        }))
      })
    }
    map.setView([next.lat, next.lng], Math.max(map.getZoom(), 15))
  }, [])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setResults([])
    setSearchError('')
    setDraft({ lat: initialLat, lng: initialLng })

    const el = mapElRef.current
    if (!el) return

    const map = L.map(el, {
      center: [initialLat || DEFAULT_CENTER[0], initialLng || DEFAULT_CENTER[1]],
      zoom: DEFAULT_ZOOM,
      scrollWheelZoom: true,
    })
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
    }).addTo(map)

    mapRef.current = map
    markerRef.current = L.marker([initialLat, initialLng], {
      icon: createPinIcon(),
      draggable: true,
    }).addTo(map)

    markerRef.current.on('dragend', () => {
      const pos = markerRef.current?.getLatLng()
      if (!pos) return
      setDraft((prev) => ({
        ...prev,
        lat: Number(pos.lat.toFixed(6)),
        lng: Number(pos.lng.toFixed(6)),
        label: undefined,
      }))
    })

    map.on('click', (e: L.LeafletMouseEvent) => {
      moveMarker(e.latlng.lat, e.latlng.lng, { label: undefined, city: undefined, street: undefined })
    })

    // Fix tile sizing inside animated drawer
    const invalidate = () => map.invalidateSize()
    const t1 = setTimeout(invalidate, 50)
    const t2 = setTimeout(invalidate, 300)

    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
      map.remove()
      mapRef.current = null
      markerRef.current = null
    }
  }, [open, initialLat, initialLng, moveMarker])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  const runSearch = async () => {
    const q = query.trim()
    if (!q) return
    setSearching(true)
    setSearchError('')
    setResults([])
    try {
      const params = new URLSearchParams({
        q,
        format: 'json',
        addressdetails: '1',
        limit: '6',
        countrycodes: 'uz',
      })
      const res = await fetch(`https://nominatim.openstreetmap.org/search?${params.toString()}`, {
        headers: { Accept: 'application/json' },
      })
      if (!res.ok) throw new Error('Search failed')
      const data = (await res.json()) as NominatimResult[]
      setResults(data)
      if (data.length === 0) setSearchError(labels.noResults)
    } catch {
      setSearchError(labels.noResults)
    } finally {
      setSearching(false)
    }
  }

  if (!open) return null

  return (
    <div className="absolute inset-0 z-[1300] flex flex-col bg-white">
      <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3.5">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{labels.title}</h3>
          <p className="mt-0.5 text-xs text-slate-500">{labels.tapHint}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="shrink-0 space-y-2 border-b border-slate-100 px-5 py-3">
        <div className="flex gap-2">
          <div className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3">
            <Search className="h-4 w-4 shrink-0 text-slate-400" size={16} variant="Linear" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  runSearch()
                }
              }}
              placeholder={labels.searchPlaceholder}
              className="w-full bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
            />
          </div>
          <Button
            type="button"
            onClick={runSearch}
            disabled={searching || !query.trim()}
            className="h-10 shrink-0 bg-blue-700 hover:bg-blue-800"
          >
            {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : labels.search}
          </Button>
        </div>

        {(results.length > 0 || searchError) && (
          <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-white">
            {searchError && results.length === 0 ? (
              <p className="px-3 py-3 text-center text-xs text-slate-400">{searchError}</p>
            ) : (
              results.map((r) => (
                <button
                  key={`${r.lat}-${r.lon}-${r.display_name}`}
                  type="button"
                  onClick={() => {
                    const picked = parseNominatim(r)
                    moveMarker(picked.lat, picked.lng, picked)
                    setResults([])
                    setQuery(r.display_name)
                  }}
                  className="flex w-full items-start gap-2 border-b border-slate-50 px-3 py-2.5 text-left last:border-0 hover:bg-slate-50"
                >
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-700" size={14} variant="Bold" />
                  <span className="text-xs text-slate-700">{r.display_name}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <div className="relative z-0 min-h-0 flex-1 isolate">
        <div ref={mapElRef} className="absolute inset-0 bg-slate-100" />
      </div>

      <div className="shrink-0 border-t border-slate-200 bg-white px-5 py-3.5">
        <div className="mb-3 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-blue-700" size={14} variant="Bold" />
          <span className="tabular-nums">
            {draft.lat.toFixed(5)}, {draft.lng.toFixed(5)}
          </span>
          {draft.label ? <span className="truncate text-slate-400">· {draft.label}</span> : null}
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-10 flex-1 border-slate-200"
            onClick={onClose}
          >
            {labels.cancel}
          </Button>
          <Button
            type="button"
            className={cn('h-10 flex-1 bg-blue-700 hover:bg-blue-800')}
            onClick={() => onConfirm(draft)}
          >
            {labels.confirm}
          </Button>
        </div>
      </div>
    </div>
  )
}
