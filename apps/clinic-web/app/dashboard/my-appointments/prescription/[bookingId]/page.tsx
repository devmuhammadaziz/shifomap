'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import Cookies from 'js-cookie'
import { getApiUrl } from '@/lib/api'
import { useLanguage } from '@/contexts/language-context'
import { useShell } from '@/components/shell-context'
import { useToast } from '@/contexts/toast-context'
import { ArrowLeft, Plus, Trash2 } from '@/components/icons'
import MedicalHistoryPanel from '@/components/medical-history-panel'
import { cn } from '@/lib/utils'

type FoodRelation = 'before_food' | 'after_food' | 'no_relation'

type Med = {
  key: string
  name: string
  dosage: string
  durationDays: number
  timesPerDay: number
  foodRelation: FoodRelation
  foodTiming: string
  notes: string
}

const FOOD: { value: FoodRelation; label: string }[] = [
  { value: 'before_food', label: 'Ovqatdan oldin' },
  { value: 'after_food', label: 'Ovqatdan keyin' },
  { value: 'no_relation', label: "Bog'liq emas" },
]

function newMed(): Med {
  return {
    key: String(Date.now()) + Math.random().toString(16).slice(2),
    name: '',
    dosage: '',
    durationDays: 7,
    timesPerDay: 3,
    foodRelation: 'after_food',
    foodTiming: '',
    notes: '',
  }
}

const fieldClass =
  'h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-blue-700'

export default function PrescriptionForBookingPage() {
  const { t } = useLanguage()
  const { setMeta } = useShell()
  const { toast } = useToast()
  const router = useRouter()
  const params = useParams<{ bookingId: string }>()
  const bookingId = params.bookingId
  const token = useMemo(() => Cookies.get('clinic_auth_token') || null, [])
  const apiUrl = getApiUrl()

  const [saving, setSaving] = useState(false)
  const [loadingExisting, setLoadingExisting] = useState(true)
  const [meds, setMeds] = useState<Med[]>([newMed()])
  const [patientId, setPatientId] = useState<string | null>(null)
  const [patientName, setPatientName] = useState('')

  const bk = ((t as { bookings?: Record<string, string> }).bookings ?? {}) as Record<string, string>

  useEffect(() => {
    setMeta({ title: bk.prescription ?? 'Retsept', subtitle: '' })
  }, [setMeta, bk.prescription])

  useEffect(() => {
    if (!token || !bookingId) return
    fetch(`${apiUrl}/v1/bookings-manage/${bookingId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((j) => {
        if (j?.success) {
          const pid = j.data?.patientId || j.data?.userId
          if (pid) setPatientId(pid)
          if (j.data?.patientName) setPatientName(j.data.patientName)
        }
      })
      .catch(() => {})
  }, [apiUrl, bookingId, token])

  const loadExisting = useCallback(async () => {
    if (!token || !bookingId) {
      setLoadingExisting(false)
      return
    }
    try {
      const res = await fetch(`${apiUrl}/v1/prescriptions/booking/${bookingId}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json()
      if (res.ok && json?.success && json.data?.medicines?.length) {
        setMeds(
          json.data.medicines.map((m: Partial<Med> & { key?: string }) => ({
            key: m.key || String(Date.now()) + Math.random().toString(16).slice(2),
            name: m.name || '',
            dosage: m.dosage || '',
            durationDays: m.durationDays || 7,
            timesPerDay: m.timesPerDay || 3,
            foodRelation: (m.foodRelation as FoodRelation) || 'after_food',
            foodTiming: m.foodTiming || '',
            notes: m.notes || '',
          }))
        )
      }
    } catch {
      /* blank form */
    } finally {
      setLoadingExisting(false)
    }
  }, [apiUrl, bookingId, token])

  useEffect(() => {
    loadExisting()
  }, [loadExisting])

  const patch = (key: string, next: Partial<Med>) => {
    setMeds((arr) => arr.map((x) => (x.key === key ? { ...x, ...next } : x)))
  }

  const save = async () => {
    if (!token) return
    const cleaned = meds
      .map((m) => ({
        key: m.key,
        name: m.name.trim(),
        dosage: m.dosage.trim(),
        durationDays: Number(m.durationDays) || 1,
        timesPerDay: Number(m.timesPerDay) || 1,
        foodRelation: m.foodRelation,
        foodTiming: m.foodTiming.trim() || null,
        notes: m.notes.trim() || null,
      }))
      .filter((m) => m.name && m.dosage)

    if (!cleaned.length) {
      toast('Dori nomi va dozasini kiriting', 'error')
      return
    }

    setSaving(true)
    try {
      const res = await fetch(`${apiUrl}/v1/prescriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ bookingId, medicines: cleaned }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || json?.success === false) {
        toast(json?.error || 'Saqlab bo‘lmadi', 'error')
        return
      }
      toast('Retsept saqlandi')
      router.push(`/dashboard/my-appointments/${bookingId}`)
    } finally {
      setSaving(false)
    }
  }

  if (loadingExisting) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-zinc-100" />
        <div className="h-40 animate-pulse rounded-xl bg-zinc-100" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={() => router.push(`/dashboard/my-appointments/${bookingId}`)}
            className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
            aria-label="Back"
          >
            <ArrowLeft className="h-4 w-4" size={16} variant="Linear" />
          </button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
              {bk.prescription ?? 'Retsept'}
            </h1>
            <p className="mt-0.5 text-sm text-zinc-500">
              {patientName || 'Bemor'} · {bk.medicines ?? 'Dorilar'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void save()}
          disabled={saving}
          className="inline-flex h-9 items-center rounded-lg bg-[#1D4ED8] px-3 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
        >
          {saving ? (bk.saving ?? 'Saqlanmoqda…') : (bk.save ?? 'Saqlash')}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          {meds.map((m, idx) => (
            <div key={m.key} className="rounded-xl border border-zinc-200 bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-zinc-900">
                  {bk.medicine ?? 'Dori'} {idx + 1}
                </p>
                {meds.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => setMeds((arr) => arr.filter((x) => x.key !== m.key))}
                    className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" size={14} variant="Linear" />
                    {bk.remove ?? "O'chirish"}
                  </button>
                ) : null}
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  className={fieldClass}
                  placeholder={bk.medicineName ?? 'Dori nomi'}
                  value={m.name}
                  onChange={(e) => patch(m.key, { name: e.target.value })}
                />
                <input
                  className={fieldClass}
                  placeholder={bk.dosage ?? 'Doza (masalan: 500 mg)'}
                  value={m.dosage}
                  onChange={(e) => patch(m.key, { dosage: e.target.value })}
                />
                <input
                  className={fieldClass}
                  type="number"
                  min={1}
                  placeholder={bk.durationDays ?? 'Davomiyligi (kun)'}
                  value={String(m.durationDays)}
                  onChange={(e) => patch(m.key, { durationDays: Number(e.target.value) })}
                />
                <input
                  className={fieldClass}
                  type="number"
                  min={1}
                  placeholder={bk.timesPerDay ?? 'Kuniga marta'}
                  value={String(m.timesPerDay)}
                  onChange={(e) => patch(m.key, { timesPerDay: Number(e.target.value) })}
                />
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {FOOD.map((f) => (
                  <button
                    key={f.value}
                    type="button"
                    onClick={() => patch(m.key, { foodRelation: f.value })}
                    className={cn(
                      'h-8 rounded-lg border px-3 text-xs font-medium transition-colors',
                      m.foodRelation === f.value
                        ? 'border-blue-700 bg-blue-50 text-blue-700'
                        : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <input
                className={cn(fieldClass, 'mt-3')}
                placeholder={bk.foodTiming ?? 'Ovqat vaqti (ixtiyoriy)'}
                value={m.foodTiming}
                onChange={(e) => patch(m.key, { foodTiming: e.target.value })}
              />
              <textarea
                placeholder={bk.notes ?? 'Izoh (ixtiyoriy)'}
                className="mt-3 min-h-[88px] w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-blue-700"
                value={m.notes}
                onChange={(e) => patch(m.key, { notes: e.target.value })}
              />
            </div>
          ))}

          <button
            type="button"
            onClick={() => setMeds((arr) => [...arr, newMed()])}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            <Plus className="h-4 w-4" size={16} variant="Linear" />
            {bk.addMedicine ?? "Dori qo'shish"}
          </button>
        </div>

        <div className="lg:col-span-2">
          <MedicalHistoryPanel patientId={patientId} />
        </div>
      </div>
    </div>
  )
}
