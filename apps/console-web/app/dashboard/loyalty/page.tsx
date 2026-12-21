"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { toast } from "sonner"
import { apiFetch } from "@/lib/api-client"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DesktopTableShell, MobileCard, MobileList, MobileRow } from "@/components/mobile-list"

type PartnerType = "clinic" | "pharmacy"
type Mode = "discount" | "cashback"
/** "visit" = a clinic without an offer: the patient's QR only confirms the visit. */
type TxMode = Mode | "visit"

type Partner = { id: string; type: PartnerType; name: string; city: string | null; active: boolean }

type Program = {
  id: string
  partnerType: PartnerType
  partnerId: string
  partnerName: string
  partnerActive: boolean
  mode: Mode
  percent: number
  isActive: boolean
  live: boolean
  startsAt: string | null
  endsAt: string | null
  maxPerPatientPerDay: number
  maxBenefitPerRedemption: number | null
  hasCashierPin: boolean
  pinLocked: boolean
  adminNote: string | null
  clinicLocked?: boolean
  lastEditedBy?: "admin" | "clinic"
  updatedAt: string
  stats: { redemptions: number; purchaseTotal: number; benefitTotal: number; lastAt: string | null }
}

type Tx = {
  id: string
  partnerType: PartnerType
  partnerName: string
  mode: TxMode
  percent: number
  purchaseAmount: number
  benefitAmount: number
  redeemedBy: string
  createdAt: string
}

type Form = {
  partnerKey: string
  mode: Mode
  percent: string
  isActive: boolean
  startsAt: string
  endsAt: string
  maxPerPatientPerDay: string
  maxBenefitPerRedemption: string
  cashierPin: string
  removePin: boolean
  adminNote: string
  clinicLocked: boolean
}

const EMPTY_FORM: Form = {
  partnerKey: "",
  mode: "discount",
  percent: "5",
  isActive: true,
  startsAt: "",
  endsAt: "",
  maxPerPatientPerDay: "1",
  maxBenefitPerRedemption: "",
  cashierPin: "",
  removePin: false,
  adminNote: "",
  clinicLocked: false,
}

const som = (n: number) => `${n.toLocaleString("ru-RU")} so'm`
const dt = (s: string | null) => (s ? new Date(s).toLocaleString("ru-RU", { dateStyle: "short", timeStyle: "short" }) : "—")
const toLocalInput = (iso: string | null) => (iso ? new Date(iso).toISOString().slice(0, 16) : "")
const modeLabel = (m: TxMode, p: number) =>
  m === "discount" ? `${p}% discount` : m === "cashback" ? `${p}% cashback` : "QR check-in (no offer)"

const selectCls =
  "h-12 w-full rounded-2xl border-[1.5px] border-[color:var(--line)] bg-white px-4 text-[15px] font-medium text-[color:var(--ink)] focus:border-[color:var(--blue)] focus:outline-none"

async function readJson(res: Response) {
  try {
    return await res.json()
  } catch {
    return null
  }
}

export default function LoyaltyAdminPage() {
  const [programs, setPrograms] = useState<Program[]>([])
  const [partners, setPartners] = useState<Partner[]>([])
  const [txs, setTxs] = useState<Tx[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<Form>(EMPTY_FORM)
  const [partnerFilter, setPartnerFilter] = useState("")

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [pr, pa, tx] = await Promise.all([
        apiFetch("/v1/loyalty/admin/programs"),
        apiFetch("/v1/loyalty/admin/partners"),
        apiFetch("/v1/loyalty/admin/transactions?limit=50"),
      ])
      const [prJ, paJ, txJ] = await Promise.all([readJson(pr), readJson(pa), readJson(tx)])
      if (!pr.ok || !prJ?.success) toast.error(prJ?.error ?? "Failed to load programs")
      setPrograms(prJ?.data?.items ?? [])
      setPartners(paJ?.data?.items ?? [])
      setTxs(txJ?.data?.items ?? [])
    } catch {
      toast.error("Failed to load QR loyalty data")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const totals = useMemo(
    () => ({
      live: programs.filter((p) => p.live).length,
      redemptions: programs.reduce((a, p) => a + p.stats.redemptions, 0),
      purchase: programs.reduce((a, p) => a + p.stats.purchaseTotal, 0),
      benefit: programs.reduce((a, p) => a + p.stats.benefitTotal, 0),
    }),
    [programs]
  )

  const filteredPartners = useMemo(() => {
    const q = partnerFilter.trim().toLowerCase()
    return q ? partners.filter((p) => p.name.toLowerCase().includes(q)) : partners
  }, [partners, partnerFilter])

  const editing = programs.find((p) => `${p.partnerType}:${p.partnerId}` === form.partnerKey) ?? null

  const edit = (p: Program) => {
    setForm({
      partnerKey: `${p.partnerType}:${p.partnerId}`,
      mode: p.mode,
      percent: String(p.percent),
      isActive: p.isActive,
      startsAt: toLocalInput(p.startsAt),
      endsAt: toLocalInput(p.endsAt),
      maxPerPatientPerDay: String(p.maxPerPatientPerDay),
      maxBenefitPerRedemption: p.maxBenefitPerRedemption ? String(p.maxBenefitPerRedemption) : "",
      cashierPin: "",
      removePin: false,
      adminNote: p.adminNote ?? "",
      clinicLocked: p.clinicLocked === true,
    })
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const save = async () => {
    const [partnerType, partnerId] = form.partnerKey.split(":")
    if (!partnerType || !partnerId) return toast.error("Choose a clinic or pharmacy")
    const percent = Number(form.percent)
    if (!Number.isInteger(percent) || percent < 1 || percent > 50) return toast.error("Percent must be 1–50")
    if (form.cashierPin && !/^\d{4,8}$/.test(form.cashierPin)) return toast.error("PIN must be 4–8 digits")

    const body: Record<string, unknown> = {
      mode: form.mode,
      percent,
      isActive: form.isActive,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : null,
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
      maxPerPatientPerDay: Number(form.maxPerPatientPerDay) || 1,
      maxBenefitPerRedemption: form.maxBenefitPerRedemption ? Number(form.maxBenefitPerRedemption) : null,
      adminNote: form.adminNote.trim() || null,
      ...(partnerType === "clinic" ? { clinicLocked: form.clinicLocked } : {}),
    }
    if (form.removePin) body.cashierPin = null
    else if (form.cashierPin) body.cashierPin = form.cashierPin

    setSaving(true)
    try {
      const res = await apiFetch(`/v1/loyalty/admin/programs/${partnerType}/${partnerId}`, {
        method: "PUT",
        body: JSON.stringify(body),
      })
      const json = await readJson(res)
      if (!res.ok || !json?.success) {
        toast.error(json?.error ?? "Save failed")
        return
      }
      toast.success("Saved")
      setForm(EMPTY_FORM)
      load()
    } finally {
      setSaving(false)
    }
  }

  /** Quick on/off from the table, keeping every other setting. */
  const toggle = async (p: Program) => {
    const res = await apiFetch(`/v1/loyalty/admin/programs/${p.partnerType}/${p.partnerId}`, {
      method: "PUT",
      body: JSON.stringify({
        mode: p.mode,
        percent: p.percent,
        isActive: !p.isActive,
        startsAt: p.startsAt,
        endsAt: p.endsAt,
        maxPerPatientPerDay: p.maxPerPatientPerDay,
        maxBenefitPerRedemption: p.maxBenefitPerRedemption,
        adminNote: p.adminNote,
      }),
    })
    const json = await readJson(res)
    if (!res.ok || !json?.success) return toast.error(json?.error ?? "Failed")
    toast.success(p.isActive ? `${p.partnerName}: turned off` : `${p.partnerName}: turned on`)
    load()
  }

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }))

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader
        title="QR Loyalty"
        description="Same data as the clinic panel. Clinics and pharmacies choose % discount (lower price at the till and in online payment) or % cashback (credited after the visit). A clinic with the offer off still has a QR: it only confirms the visit at reception. The partner funds the benefit; ShifoYo'l issues one-time QR codes and keeps the ledger."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Live offers", String(totals.live)],
          ["Redemptions", String(totals.redemptions)],
          ["Purchases via QR", som(totals.purchase)],
          ["Discount + cashback", som(totals.benefit)],
        ].map(([label, value]) => (
          <Card key={label}>
            <CardContent className="p-4">
              <p className="text-xs font-medium text-[color:var(--ink-3)]">{label}</p>
              <p className="mt-1 text-lg font-semibold text-[color:var(--ink)]">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle>{editing ? `Edit: ${editing.partnerName}` : "Set up an offer"}</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-3 p-4 pt-0 sm:grid-cols-2 sm:p-6 sm:pt-0 lg:grid-cols-3">
          <div className="space-y-2 sm:col-span-2 lg:col-span-3">
            <Input placeholder="Search partner…" value={partnerFilter} onChange={(e) => setPartnerFilter(e.target.value)} />
            <select className={selectCls} value={form.partnerKey} onChange={(e) => set("partnerKey", e.target.value)}>
              <option value="">— Choose clinic or pharmacy —</option>
              {filteredPartners.map((p) => (
                <option key={`${p.type}:${p.id}`} value={`${p.type}:${p.id}`}>
                  {p.type === "clinic" ? "🏥" : "💊"} {p.name}
                  {p.city ? ` · ${p.city}` : ""}
                  {p.active ? "" : " (inactive)"}
                </option>
              ))}
            </select>
          </div>

          <label className="space-y-1 text-sm font-medium text-[color:var(--ink-2)]">
            Type
            <select className={selectCls} value={form.mode} onChange={(e) => set("mode", e.target.value as Mode)}>
              <option value="discount">% discount — at the till and in online payment</option>
              <option value="cashback">% cashback — to patient balance after the visit</option>
            </select>
          </label>
          <label className="space-y-1 text-sm font-medium text-[color:var(--ink-2)]">
            Percent (1–50)
            <Input inputMode="numeric" value={form.percent} onChange={(e) => set("percent", e.target.value)} />
          </label>
          <label className="space-y-1 text-sm font-medium text-[color:var(--ink-2)]">
            Max benefit per use, so'm (optional)
            <Input
              inputMode="numeric"
              placeholder="No cap"
              value={form.maxBenefitPerRedemption}
              onChange={(e) => set("maxBenefitPerRedemption", e.target.value)}
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-[color:var(--ink-2)]">
            Starts (optional)
            <Input type="datetime-local" value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} />
          </label>
          <label className="space-y-1 text-sm font-medium text-[color:var(--ink-2)]">
            Ends (optional)
            <Input type="datetime-local" value={form.endsAt} onChange={(e) => set("endsAt", e.target.value)} />
          </label>
          <label className="space-y-1 text-sm font-medium text-[color:var(--ink-2)]">
            Uses per patient per day
            <Input inputMode="numeric" value={form.maxPerPatientPerDay} onChange={(e) => set("maxPerPatientPerDay", e.target.value)} />
          </label>
          <label className="space-y-1 text-sm font-medium text-[color:var(--ink-2)]">
            Cashier PIN (4–8 digits){editing?.hasCashierPin ? " — set, leave empty to keep" : ""}
            <Input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              value={form.cashierPin}
              disabled={form.removePin}
              onChange={(e) => set("cashierPin", e.target.value.replace(/\D/g, "").slice(0, 8))}
            />
          </label>
          <label className="space-y-1 text-sm font-medium text-[color:var(--ink-2)] sm:col-span-2">
            Admin note (contract, contact…)
            <Input value={form.adminNote} onChange={(e) => set("adminNote", e.target.value)} />
          </label>

          <div className="flex flex-wrap items-center gap-4 sm:col-span-2 lg:col-span-3">
            <label className="flex items-center gap-2 text-sm font-medium text-[color:var(--ink)]">
              <input type="checkbox" checked={form.isActive} onChange={(e) => set("isActive", e.target.checked)} />
              Active
              <span className="text-xs font-normal text-[color:var(--ink-3)]">
                {form.partnerKey.startsWith("clinic:") ? "(off → QR only confirms the visit)" : "(off → no QR at this pharmacy)"}
              </span>
            </label>
            {form.partnerKey.startsWith("clinic:") ? (
              <label className="flex items-center gap-2 text-sm font-medium text-[color:var(--ink)]">
                <input type="checkbox" checked={form.clinicLocked} onChange={(e) => set("clinicLocked", e.target.checked)} />
                Lock (clinic can&apos;t change it from its panel)
              </label>
            ) : null}
            {editing?.hasCashierPin ? (
              <label className="flex items-center gap-2 text-sm font-medium text-[color:var(--err)]">
                <input type="checkbox" checked={form.removePin} onChange={(e) => set("removePin", e.target.checked)} />
                Remove cashier PIN
              </label>
            ) : null}
            <div className="ml-auto flex gap-2">
              {form.partnerKey ? (
                <Button variant="outline" onClick={() => setForm(EMPTY_FORM)}>
                  Cancel
                </Button>
              ) : null}
              <Button onClick={save} disabled={saving || !form.partnerKey}>
                {saving ? "Saving…" : "Save"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle>Offers</CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
          {loading ? (
            <p className="py-8 text-sm text-[color:var(--ink-3)]">Loading...</p>
          ) : (
            <>
              <MobileList empty="No offers yet.">
                {programs.map((p) => (
                  <MobileCard key={p.id}>
                    <p className="mb-2 text-[16px] font-semibold text-[color:var(--ink)]">{p.partnerName}</p>
                    <MobileRow label="Offer" value={modeLabel(p.mode, p.percent)} />
                    <MobileRow label="Status" value={p.live ? "Live" : p.isActive ? "Scheduled / partner inactive" : "Off"} />
                    <MobileRow label="Uses" value={`${p.stats.redemptions} · ${som(p.stats.benefitTotal)}`} />
                    <MobileRow label="Cashier PIN" value={p.pinLocked ? "Locked" : p.hasCashierPin ? "Set" : "Not set"} />
                    <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => edit(p)}>
                      Edit
                    </Button>
                  </MobileCard>
                ))}
              </MobileList>
              <DesktopTableShell>
                <table className="w-full text-sm">
                  <thead className="bg-[color:var(--canvas)] text-left text-[color:var(--ink-2)]">
                    <tr>
                      <th className="p-3">Partner</th>
                      <th className="p-3">Offer</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Period</th>
                      <th className="p-3">Uses</th>
                      <th className="p-3">Purchases / benefit</th>
                      <th className="p-3">PIN</th>
                      <th className="p-3" />
                    </tr>
                  </thead>
                  <tbody>
                    {programs.map((p) => (
                      <tr key={p.id} className="border-t border-[color:var(--line)]">
                        <td className="p-3 font-medium text-[color:var(--ink)]">
                          {p.partnerType === "clinic" ? "🏥" : "💊"} {p.partnerName}
                        </td>
                        <td className="p-3">{modeLabel(p.mode, p.percent)}</td>
                        <td className="p-3">
                          <span
                            className={
                              p.live
                                ? "rounded-full bg-[color:rgba(16,185,129,0.12)] px-2 py-1 text-xs font-semibold text-emerald-700"
                                : "rounded-full bg-[color:var(--canvas)] px-2 py-1 text-xs font-semibold text-[color:var(--ink-3)]"
                            }
                          >
                            {p.live ? "Live" : p.isActive ? "Not live" : "Off"}
                          </span>
                          {p.partnerType === "clinic" ? (
                            <span className="ml-1 text-[11px] text-[color:var(--ink-3)]">
                              {p.clinicLocked ? "· locked" : p.lastEditedBy === "clinic" ? "· set by clinic" : "· set by admin"}
                            </span>
                          ) : null}
                        </td>
                        <td className="p-3 text-[color:var(--ink-2)]">
                          {dt(p.startsAt)} → {dt(p.endsAt)}
                        </td>
                        <td className="p-3">{p.stats.redemptions}</td>
                        <td className="p-3 text-[color:var(--ink-2)]">
                          {som(p.stats.purchaseTotal)} / {som(p.stats.benefitTotal)}
                        </td>
                        <td className="p-3 text-[color:var(--ink-2)]">{p.pinLocked ? "Locked" : p.hasCashierPin ? "Set" : "—"}</td>
                        <td className="p-3">
                          <button className="min-h-11 rounded-full px-3 py-2 text-xs font-semibold text-[color:var(--blue)]" onClick={() => edit(p)}>
                            Edit
                          </button>
                          <button className="min-h-11 rounded-full px-3 py-2 text-xs font-semibold text-[color:var(--ink-2)]" onClick={() => toggle(p)}>
                            {p.isActive ? "Turn off" : "Turn on"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </DesktopTableShell>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle>Recent redemptions</CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
          {txs.length === 0 ? (
            <p className="py-6 text-sm text-[color:var(--ink-3)]">No redemptions yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-[color:var(--ink-2)]">
                  <tr>
                    <th className="p-2">Time</th>
                    <th className="p-2">Partner</th>
                    <th className="p-2">Offer</th>
                    <th className="p-2">Purchase</th>
                    <th className="p-2">Benefit</th>
                    <th className="p-2">By</th>
                  </tr>
                </thead>
                <tbody>
                  {txs.map((t) => (
                    <tr key={t.id} className="border-t border-[color:var(--line)]">
                      <td className="p-2 text-[color:var(--ink-2)]">{dt(t.createdAt)}</td>
                      <td className="p-2">{t.partnerName}</td>
                      <td className="p-2">{modeLabel(t.mode, t.percent)}</td>
                      <td className="p-2">{som(t.purchaseAmount)}</td>
                      <td className="p-2 font-semibold">{som(t.benefitAmount)}</td>
                      <td className="p-2 text-[color:var(--ink-3)]">{t.redeemedBy}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
