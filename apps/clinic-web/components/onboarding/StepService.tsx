'use client'

import { useEffect, useState } from 'react'
import { useLanguage } from '@/contexts/language-context'
import { getApiUrl } from '@/lib/api'
import {
  fetchMyClinic,
  getClinicAuthHeaders,
  type ClinicOnboardingData,
} from '@/lib/clinic-onboarding'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Loader2 } from '@/components/icons'

type Props = {
  clinic: ClinicOnboardingData
  onDone: (clinic: ClinicOnboardingData) => void
  onSkip: () => void
}

type GlobalCategory = { _id: string; name: string }

export function StepService({ clinic, onDone, onSkip }: Props) {
  const { t } = useLanguage()
  const o = t.onboarding
  const branchId = clinic.branches?.[0]?._id ?? ''
  const doctorId = clinic.doctors?.[0]?._id ?? ''
  const canCreate = Boolean(branchId && doctorId)

  const [categories, setCategories] = useState<GlobalCategory[]>([])
  const [categoryId, setCategoryId] = useState('')
  const [title, setTitle] = useState('')
  const [price, setPrice] = useState('')
  const [durationMin, setDurationMin] = useState('30')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const res = await fetch(`${getApiUrl()}/v1/service-categories`)
        const json = await res.json().catch(() => ({}))
        if (cancelled) return
        const items: GlobalCategory[] = json?.data?.items ?? []
        setCategories(items)
        if (items[0]?._id) setCategoryId(items[0]._id)
      } catch {
        if (!cancelled) setCategories([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (!canCreate) {
      setError(o.serviceNeedDoctor)
      return
    }
    if (!title.trim() || !categoryId) {
      setError(o.requiredHint)
      return
    }
    const amount = parseFloat(price)
    const dur = parseInt(durationMin, 10)
    if (isNaN(amount) || amount < 0 || isNaN(dur) || dur < 1) {
      setError(o.requiredHint)
      return
    }
    setSaving(true)
    try {
      const res = await fetch(`${getApiUrl()}/v1/clinics/my-clinic/services`, {
        method: 'POST',
        headers: getClinicAuthHeaders(),
        body: JSON.stringify({
          title: title.trim(),
          description: '',
          categoryId,
          durationMin: dur,
          price: { amount, currency: 'UZS' },
          branchIds: [branchId],
          doctorIds: [doctorId],
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok || !json.success) {
        setError(json.error || o.errorGeneric)
        return
      }
      const next = await fetchMyClinic()
      if (next) onDone(next)
      else onSkip()
    } catch {
      setError(o.errorNetwork)
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <p className="text-sm text-gray-600">{o.serviceSkipHint}</p>

      {!canCreate ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {o.serviceNeedDoctor}
        </div>
      ) : (
        <>
          <div>
            <Label>{o.serviceCategory}</Label>
            <select
              className="mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-blue-700"
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              required
            >
              {categories.length === 0 ? (
                <option value="">—</option>
              ) : (
                categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))
              )}
            </select>
          </div>
          <div>
            <Label>{o.serviceTitle}</Label>
            <Input className="mt-1" value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <Label>{o.servicePrice}</Label>
              <Input
                className="mt-1"
                type="number"
                min={0}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
            </div>
            <div>
              <Label>{o.serviceDuration}</Label>
              <Input
                className="mt-1"
                type="number"
                min={1}
                max={480}
                value={durationMin}
                onChange={(e) => setDurationMin(e.target.value)}
              />
            </div>
          </div>
        </>
      )}

      {error ? <p className="text-sm text-red-600">{error}</p> : null}

      <div className="flex flex-col sm:flex-row gap-2">
        <Button type="button" variant="outline" className="flex-1" onClick={onSkip} disabled={saving}>
          {canCreate ? o.skip : o.finish}
        </Button>
        {canCreate ? (
          <Button type="submit" className="flex-1" disabled={saving || !categoryId}>
            {saving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {o.saving}
              </>
            ) : (
              o.finish
            )}
          </Button>
        ) : null}
      </div>
    </form>
  )
}
