"use client"

import { useCallback, useEffect, useState } from "react"
import { toast } from "sonner"
import { apiFetch } from "@/lib/api-client"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

type Pack = { size: number; price: number | null }
type Settings = { baseMonthlyLimit: number; packs: Pack[]; currency: string; storyHours: number; paymentNote: string | null }
type ClinicRow = {
  clinicId: string
  clinicName: string
  active: boolean
  limit: number
  customLimit: number | null
  used: number
  extraCredits: number
  postsTotal: number
  storiesTotal: number
  lastAt: string | null
}
type PackRequest = {
  id: string
  clinicId: string
  clinicName: string
  packSize: number
  price: number | null
  currency: string
  status: "pending" | "approved" | "rejected"
  clinicNote: string | null
  adminNote: string | null
  createdAt: string
  decidedAt: string | null
}
type Item = {
  id: string
  kind: "post" | "story"
  title: string | null
  caption: string | null
  imageUrl: string
  clinicName: string | null
  quotaSource: string | null
  expiresAt: string | null
  createdAt: string
}

const dt = (s: string | null) => (s ? new Date(s).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" }) : "—")
const money = (p: number | null, c: string) => (p == null ? "price not set" : `${p.toLocaleString("ru-RU")} ${c}`)

async function readJson(res: Response) {
  try {
    return await res.json()
  } catch {
    return null
  }
}

export default function ClinicContentAdminPage() {
  const [loading, setLoading] = useState(true)
  const [month, setMonth] = useState("")
  const [settings, setSettings] = useState<Settings | null>(null)
  const [clinics, setClinics] = useState<ClinicRow[]>([])
  const [requests, setRequests] = useState<PackRequest[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [q, setQ] = useState("")
  const [savingSettings, setSavingSettings] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [ov, it] = await Promise.all([
        apiFetch("/v1/clinic-content/admin/overview"),
        apiFetch("/v1/clinic-content/admin/items?limit=60"),
      ])
      const [ovJ, itJ] = await Promise.all([readJson(ov), readJson(it)])
      if (!ov.ok || !ovJ?.success) toast.error(ovJ?.error ?? "Failed to load")
      setMonth(ovJ?.data?.month ?? "")
      setSettings(ovJ?.data?.settings ?? null)
      setClinics(ovJ?.data?.clinics ?? [])
      setRequests(ovJ?.data?.requests ?? [])
      setItems(itJ?.data?.items ?? [])
    } catch {
      toast.error("Failed to load clinic content")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const saveSettings = async () => {
    if (!settings) return
    setSavingSettings(true)
    try {
      const res = await apiFetch("/v1/clinic-content/admin/settings", { method: "PUT", body: JSON.stringify(settings) })
      const json = await readJson(res)
      if (!res.ok || !json?.success) return toast.error(json?.error ?? "Save failed")
      toast.success("Settings saved")
      load()
    } finally {
      setSavingSettings(false)
    }
  }

  const decide = async (r: PackRequest, approve: boolean) => {
    const verb = approve ? "approve (payment received)" : "reject"
    if (!window.confirm(`${r.clinicName}: ${verb} +${r.packSize} posts?`)) return
    const res = await apiFetch(`/v1/clinic-content/admin/pack-requests/${r.id}/${approve ? "approve" : "reject"}`, {
      method: "POST",
      body: JSON.stringify({}),
    })
    const json = await readJson(res)
    if (!res.ok || !json?.success) return toast.error(json?.error ?? "Failed")
    toast.success(approve ? `+${r.packSize} credits added` : "Rejected")
    load()
  }

  const updateClinic = async (c: ClinicRow, body: { monthlyLimit?: number | null; extraCreditsDelta?: number }) => {
    const res = await apiFetch(`/v1/clinic-content/admin/clinics/${c.clinicId}`, { method: "PUT", body: JSON.stringify(body) })
    const json = await readJson(res)
    if (!res.ok || !json?.success) return toast.error(json?.error ?? "Failed")
    toast.success("Updated")
    load()
  }

  const editLimit = (c: ClinicRow) => {
    const v = window.prompt(
      `Monthly limit for ${c.clinicName} (empty = default ${settings?.baseMonthlyLimit ?? 3})`,
      c.customLimit != null ? String(c.customLimit) : ""
    )
    if (v === null) return
    const n = v.trim() === "" ? null : Number(v)
    if (n !== null && (!Number.isInteger(n) || n < 0 || n > 100)) return toast.error("0–100")
    updateClinic(c, { monthlyLimit: n })
  }

  const addCredits = (c: ClinicRow) => {
    const v = window.prompt(`Add extra credits for ${c.clinicName} (negative to remove)`, "3")
    if (v === null) return
    const n = Number(v)
    if (!Number.isInteger(n) || n === 0) return toast.error("Whole number, not 0")
    updateClinic(c, { extraCreditsDelta: n })
  }

  const removeItem = async (it: Item) => {
    if (!window.confirm(`Delete this ${it.kind} by ${it.clinicName}? The clinic's slot is not refunded.`)) return
    const path = it.kind === "post" ? `/v1/posts/${it.id}` : `/v1/stories/admin/${it.id}`
    const res = await apiFetch(path, { method: "DELETE" })
    if (!res.ok) return toast.error("Delete failed")
    toast.success("Deleted")
    load()
  }

  const pending = requests.filter((r) => r.status === "pending")
  const shown = clinics.filter((c) => !q.trim() || c.clinicName.toLowerCase().includes(q.trim().toLowerCase()))

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="Clinic posts & stories"
        description={`Each clinic can publish ${settings?.baseMonthlyLimit ?? 3} posts/stories per month. More via paid packs you approve here. Month: ${month || "—"}`}
      />

      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle>Pack requests {pending.length ? `· ${pending.length} pending` : ""}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 p-4 pt-0 sm:p-6 sm:pt-0">
          {requests.length === 0 ? (
            <p className="text-sm text-[color:var(--ink-3)]">No requests yet.</p>
          ) : (
            requests.slice(0, 30).map((r) => (
              <div key={r.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-[color:var(--line)] p-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[color:var(--ink)]">
                    {r.clinicName} · +{r.packSize} posts · {money(r.price, r.currency)}
                  </p>
                  <p className="text-xs text-[color:var(--ink-3)]">
                    {dt(r.createdAt)}
                    {r.clinicNote ? ` · “${r.clinicNote}”` : ""}
                  </p>
                </div>
                {r.status === "pending" ? (
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => decide(r, true)}>
                      Paid → approve
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => decide(r, false)}>
                      Reject
                    </Button>
                  </div>
                ) : (
                  <span
                    className={
                      r.status === "approved"
                        ? "rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700"
                        : "rounded-full bg-[color:var(--canvas)] px-2 py-1 text-xs font-semibold text-[color:var(--ink-3)]"
                    }
                  >
                    {r.status} {r.decidedAt ? `· ${dt(r.decidedAt)}` : ""}
                  </span>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle>Clinics this month</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 p-4 pt-0 sm:p-6 sm:pt-0">
          <Input placeholder="Search clinic…" value={q} onChange={(e) => setQ(e.target.value)} />
          {loading ? (
            <p className="py-6 text-sm text-[color:var(--ink-3)]">Loading…</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-[color:var(--ink-2)]">
                  <tr>
                    <th className="p-2">Clinic</th>
                    <th className="p-2">Used / limit</th>
                    <th className="p-2">Extra credits</th>
                    <th className="p-2">Posts · stories (all time)</th>
                    <th className="p-2">Last</th>
                    <th className="p-2" />
                  </tr>
                </thead>
                <tbody>
                  {shown.map((c) => (
                    <tr key={c.clinicId} className="border-t border-[color:var(--line)]">
                      <td className="p-2 font-medium text-[color:var(--ink)]">
                        {c.clinicName}
                        {c.active ? "" : " (inactive)"}
                      </td>
                      <td className="p-2">
                        <span className={c.used >= c.limit ? "font-semibold text-[color:var(--err)]" : ""}>
                          {c.used} / {c.limit}
                        </span>
                        {c.customLimit != null ? <span className="ml-1 text-xs text-[color:var(--ink-3)]">custom</span> : null}
                      </td>
                      <td className="p-2">{c.extraCredits}</td>
                      <td className="p-2 text-[color:var(--ink-2)]">
                        {c.postsTotal} · {c.storiesTotal}
                      </td>
                      <td className="p-2 text-[color:var(--ink-2)]">{dt(c.lastAt)}</td>
                      <td className="whitespace-nowrap p-2">
                        <button className="px-2 text-xs font-semibold text-[color:var(--blue)]" onClick={() => editLimit(c)}>
                          Limit
                        </button>
                        <button className="px-2 text-xs font-semibold text-[color:var(--blue)]" onClick={() => addCredits(c)}>
                          + Credits
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle>Recent clinic posts & stories</CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
          {items.length === 0 ? (
            <p className="text-sm text-[color:var(--ink-3)]">Nothing published by clinics yet.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {items.map((it) => (
                <div key={`${it.kind}:${it.id}`} className="overflow-hidden rounded-2xl border border-[color:var(--line)] bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={it.imageUrl} alt="" className="aspect-square w-full object-cover" />
                  <div className="space-y-1 p-2">
                    <p className="truncate text-xs font-semibold text-[color:var(--ink)]">{it.clinicName}</p>
                    <p className="line-clamp-2 text-xs text-[color:var(--ink-2)]">{it.kind === "story" ? it.title : it.caption || "—"}</p>
                    <p className="text-[11px] text-[color:var(--ink-3)]">
                      {it.kind} · {it.quotaSource ?? "—"} · {dt(it.createdAt)}
                    </p>
                    <button className="text-xs font-semibold text-[color:var(--err)]" onClick={() => removeItem(it)}>
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {settings ? (
        <Card>
          <CardHeader className="p-4 sm:p-6">
            <CardTitle>Limits & pack prices</CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-3 p-4 pt-0 sm:grid-cols-2 sm:p-6 sm:pt-0 lg:grid-cols-4">
            <label className="space-y-1 text-sm font-medium text-[color:var(--ink-2)]">
              Free posts per month
              <Input
                inputMode="numeric"
                value={String(settings.baseMonthlyLimit)}
                onChange={(e) => setSettings({ ...settings, baseMonthlyLimit: Number(e.target.value.replace(/\D/g, "")) || 0 })}
              />
            </label>
            <label className="space-y-1 text-sm font-medium text-[color:var(--ink-2)]">
              Currency
              <Input value={settings.currency} onChange={(e) => setSettings({ ...settings, currency: e.target.value.toUpperCase().slice(0, 8) })} />
            </label>
            <label className="space-y-1 text-sm font-medium text-[color:var(--ink-2)]">
              Story lifetime (hours)
              <Input
                inputMode="numeric"
                value={String(settings.storyHours)}
                onChange={(e) => setSettings({ ...settings, storyHours: Number(e.target.value.replace(/\D/g, "")) || 24 })}
              />
            </label>
            <div />
            {settings.packs.map((p, i) => (
              <div key={i} className="grid grid-cols-2 gap-2 sm:col-span-2">
                <label className="space-y-1 text-sm font-medium text-[color:var(--ink-2)]">
                  Pack {i + 1}: posts
                  <Input
                    inputMode="numeric"
                    value={String(p.size)}
                    onChange={(e) => {
                      const packs = [...settings.packs]
                      packs[i] = { ...p, size: Number(e.target.value.replace(/\D/g, "")) || 1 }
                      setSettings({ ...settings, packs })
                    }}
                  />
                </label>
                <label className="space-y-1 text-sm font-medium text-[color:var(--ink-2)]">
                  Price ({settings.currency})
                  <Input
                    inputMode="decimal"
                    placeholder="not set"
                    value={p.price == null ? "" : String(p.price)}
                    onChange={(e) => {
                      const packs = [...settings.packs]
                      const v = e.target.value.replace(/[^\d.]/g, "")
                      packs[i] = { ...p, price: v === "" ? null : Number(v) }
                      setSettings({ ...settings, packs })
                    }}
                  />
                </label>
              </div>
            ))}
            <label className="space-y-1 text-sm font-medium text-[color:var(--ink-2)] sm:col-span-2 lg:col-span-4">
              Payment instructions shown to clinics
              <Input
                placeholder="e.g. Pay via Click/Payme to … and send the receipt to @shifoyol_admin"
                value={settings.paymentNote ?? ""}
                onChange={(e) => setSettings({ ...settings, paymentNote: e.target.value || null })}
              />
            </label>
            <div className="sm:col-span-2 lg:col-span-4">
              <Button onClick={saveSettings} disabled={savingSettings}>
                {savingSettings ? "Saving…" : "Save settings"}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}
