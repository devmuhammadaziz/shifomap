'use client'

import { useEffect, useMemo, useState } from 'react'
import Cookies from 'js-cookie'
import { getApiUrl } from '@/lib/api'
import { useLanguage } from '@/contexts/language-context'
import { Stethoscope } from '@/components/icons'

type Entry = {
  _id: string
  name: string
  description: string
  durationDays: number
  createdAt: string
}

export default function MedicalHistoryPanel({ patientId }: { patientId: string | null | undefined }) {
  const { language } = useLanguage()
  const token = useMemo(() => Cookies.get('clinic_auth_token') || null, [])
  const apiUrl = getApiUrl()
  const [items, setItems] = useState<Entry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const uz = language !== 'ru'

  useEffect(() => {
    if (!patientId || !token) {
      setLoading(false)
      return
    }
    const run = async () => {
      try {
        const res = await fetch(`${apiUrl}/v1/medical-history/patient/${patientId}`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        const json = await res.json()
        if (res.ok && json?.success) setItems(json.data ?? [])
        else setError(json?.error ?? 'Failed')
      } catch (e) {
        setError((e as Error).message)
      } finally {
        setLoading(false)
      }
    }
    run()
  }, [apiUrl, patientId, token])

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-5">
      <div className="flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
          <Stethoscope className="h-4 w-4" size={16} variant="Bold" />
        </div>
        <p className="text-sm font-semibold text-zinc-900">{uz ? 'Kasallik tarixi' : 'История болезней'}</p>
      </div>
      <div className="mt-4">
        {loading ? (
          <div className="space-y-2">
            <div className="h-12 animate-pulse rounded-lg bg-zinc-100" />
            <div className="h-12 animate-pulse rounded-lg bg-zinc-100" />
          </div>
        ) : error ? (
          <p className="text-sm text-zinc-500">{uz ? 'Tarix ochilmadi' : 'История недоступна'}</p>
        ) : items.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-200 bg-zinc-50 px-4 py-8 text-center">
            <p className="text-sm text-zinc-500">
              {uz ? 'Bemor hozircha tarix kiritmagan' : 'Пациент пока не заполнил историю'}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {items.map((it) => (
              <div key={it._id} className="rounded-lg border border-zinc-200 px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm font-medium text-zinc-900">{it.name}</p>
                  <span className="whitespace-nowrap text-xs text-zinc-500">
                    {it.durationDays} {uz ? 'kun' : 'дн.'}
                  </span>
                </div>
                {it.description ? (
                  <p className="mt-1 whitespace-pre-wrap text-xs text-zinc-600">{it.description}</p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
