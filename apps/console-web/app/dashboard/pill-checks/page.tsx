"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Cookies from "js-cookie"
import { toast } from "sonner"
import { getApiUrl } from "@/lib/api"
import { PillBottle } from "lucide-react"

type Row = {
  patientName: string
  patientPhone: string
  pillName: string
  reminderId: string
  takenCount: number
  skippedCount: number
  lastTakenAt: string | null
}

export default function PillChecksPage() {
  const apiUrl = getApiUrl()
  const token = useMemo(() => Cookies.get("console_auth_token") || null, [])
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [from, setFrom] = useState("")
  const [to, setTo] = useState("")
  const [q, setQ] = useState("")

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const sp = new URLSearchParams()
      if (from) sp.set("from", from)
      if (to) sp.set("to", to)
      if (q.trim()) sp.set("q", q.trim())
      const res = await fetch(`${apiUrl}/v1/admin/pill-check-stats?${sp.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json()
      if (!res.ok || !json?.success) {
        toast.error(json?.error ?? "Failed to load pill check-ins")
        setRows([])
        return
      }
      setRows(json.data?.rows ?? [])
    } catch {
      toast.error("Failed to load pill check-ins")
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [apiUrl, from, to, q, token])

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-4 mb-6">
        <div>
          <h1 className="text-h1 text-[color:var(--ink)]">Pill check-ins</h1>
          <p className="text-sm text-[color:var(--ink-3)] mt-1">Custom reminder “Ichdim” events (taken / skipped)</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1 block text-xs text-[color:var(--ink-3)]">From</label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="h-12 w-full rounded-2xl border-[1.5px] border-[color:var(--line)] bg-white px-3 text-[15px]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[color:var(--ink-3)]">To</label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="h-12 w-full rounded-2xl border-[1.5px] border-[color:var(--line)] bg-white px-3 text-[15px]"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-1">
            <label className="mb-1 block text-xs text-[color:var(--ink-3)]">Search</label>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Name, phone, pill…"
              className="h-12 w-full rounded-2xl border-[1.5px] border-[color:var(--line)] bg-white px-3 text-[15px]"
            />
          </div>
          <button
            type="button"
            onClick={() => load()}
            className="h-12 w-full rounded-full bg-[color:var(--blue)] px-4 text-[15px] font-semibold text-white shadow-press sm:self-end"
          >
            Apply
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center text-[color:var(--ink-3)]">Loading...</div>
      ) : rows.length === 0 ? (
        <div className="rounded-[28px] border border-[color:var(--line)] bg-white p-10 text-center sm:p-16">
          <PillBottle className="mx-auto mb-3 h-10 w-10 text-[color:var(--ink-3)]" />
          <p className="font-medium text-[color:var(--ink-2)]">No pill check-ins in this range</p>
        </div>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {rows.map((r) => (
              <div
                key={`${r.patientPhone}-${r.reminderId}`}
                className="rounded-[24px] border border-[color:var(--line)] bg-white p-4 shadow-editorial"
              >
                <p className="text-[16px] font-semibold text-[color:var(--ink)]">{r.patientName}</p>
                <p className="mt-1 text-[13px] text-[color:var(--ink-2)]">{r.patientPhone}</p>
                <p className="mt-2 text-[14px] font-semibold text-[color:var(--ink)]">{r.pillName}</p>
                <div className="mt-3 flex gap-4 text-[13px]">
                  <span className="font-semibold text-[color:var(--ok)]">Taken {r.takenCount}</span>
                  <span className="font-semibold text-[color:var(--err)]">Skipped {r.skippedCount}</span>
                </div>
                <p className="mt-2 text-[12px] text-[color:var(--ink-3)]">
                  Last: {r.lastTakenAt ? new Date(r.lastTakenAt).toLocaleString() : "—"}
                </p>
              </div>
            ))}
          </div>
          <div className="hidden overflow-x-auto rounded-[28px] border border-[color:var(--line)] bg-white md:block">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-[color:var(--canvas)] text-left text-[color:var(--ink-2)]">
                <tr>
                  <th className="p-3 font-semibold">Patient</th>
                  <th className="p-3 font-semibold">Phone</th>
                  <th className="p-3 font-semibold">Pill</th>
                  <th className="p-3 text-right font-semibold">Taken</th>
                  <th className="p-3 text-right font-semibold">Skipped</th>
                  <th className="p-3 font-semibold">Last taken</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={`${r.patientPhone}-${r.reminderId}`} className="border-t border-[color:var(--line)]">
                    <td className="p-3 font-medium text-[color:var(--ink)]">{r.patientName}</td>
                    <td className="p-3 text-[color:var(--ink-2)]">{r.patientPhone}</td>
                    <td className="p-3 text-[color:var(--ink)]">{r.pillName}</td>
                    <td className="p-3 text-right tabular-nums">{r.takenCount}</td>
                    <td className="p-3 text-right tabular-nums">{r.skippedCount}</td>
                    <td className="p-3 text-[color:var(--ink-2)]">
                      {r.lastTakenAt ? new Date(r.lastTakenAt).toLocaleString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
