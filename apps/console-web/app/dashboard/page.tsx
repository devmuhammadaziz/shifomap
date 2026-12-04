"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Cookies from "js-cookie"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { getApiUrl } from "@/lib/api"
import { Profile2User, Hospital, Card as CardIcon, Activity, Magicpen, Refresh } from "iconsax-react"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"

type DashboardStats = {
  usersCount: number
  clinicsCount: number
  paidClinicsCount: number
  dailyActiveCount: number
  aiConversationsTotal: number
  paidClinics: Array<{ _id: string; name: string; plan: string; status: string }>
  dailyActiveUsers: Array<{ _id: string; name: string; lastActive: string | null }>
}

const KPIS = [
  { key: "usersCount" as const, label: "Users", hint: "Total patients", Icon: Profile2User },
  { key: "clinicsCount" as const, label: "Clinics", hint: "Registered", Icon: Hospital },
  { key: "paidClinicsCount" as const, label: "Paid", hint: "Paid plans", Icon: CardIcon },
  { key: "dailyActiveCount" as const, label: "Daily active", hint: "Active today", Icon: Activity },
  { key: "aiConversationsTotal" as const, label: "AI chats", hint: "Conversations", Icon: Magicpen },
]

export default function DashboardPage() {
  const apiUrl = getApiUrl()
  const token = useMemo(() => Cookies.get("console_auth_token") || null, [])
  const [loading, setLoading] = useState(true)
  const [stats, setStats] = useState<DashboardStats>({
    usersCount: 0,
    clinicsCount: 0,
    paidClinicsCount: 0,
    dailyActiveCount: 0,
    aiConversationsTotal: 0,
    paidClinics: [],
    dailyActiveUsers: [],
  })

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const res = await fetch(`${apiUrl}/v1/users/dashboard-stats`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json()
      if (res.ok && json?.success) {
        setStats(json.data)
      }
    } finally {
      setLoading(false)
    }
  }, [apiUrl, token])

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="space-y-5 sm:space-y-8">
      <PageHeader
        title="Dashboard"
        description="Platform overview — users, clinics, activity"
        actions={
          <Button variant="outline" className="w-full sm:w-auto" onClick={load}>
            <Refresh size={18} color="currentColor" variant="Linear" />
            Refresh
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-5">
        {KPIS.map(({ key, label, hint, Icon }, i) => (
          <Card key={key} className="overflow-hidden">
            <CardContent className="p-4 sm:p-5">
              <div className="flex items-start justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)]">
                  <Icon size={18} color="var(--ink)" variant="Linear" />
                </div>
                {i === 0 ? (
                  <span className="h-2 w-2 rounded-full bg-[color:var(--amber)]" aria-hidden />
                ) : null}
              </div>
              <p className="mt-4 text-[28px] font-semibold leading-none tracking-tight text-[color:var(--ink)] tabular-nums sm:text-[34px]">
                {loading ? "…" : stats[key]}
              </p>
              <p className="mt-2 text-[15px] font-semibold text-[color:var(--ink)]">{label}</p>
              <p className="mt-0.5 text-[13px] font-medium text-[color:var(--ink-3)]">{hint}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Paid clinics</CardTitle>
            <CardDescription>Clinics on paid subscription plans</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="max-h-72 divide-y divide-[color:var(--line)] overflow-y-auto">
              {stats.paidClinics.map((c) => (
                <li key={c._id} className="flex min-h-14 items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="truncate text-[15px] font-semibold text-[color:var(--ink)]">{c.name}</span>
                  <Badge variant="blue">{c.plan}</Badge>
                </li>
              ))}
              {!loading && stats.paidClinics.length === 0 ? (
                <li className="py-8 text-center text-[13px] font-medium text-[color:var(--ink-3)]">
                  No paid clinics
                </li>
              ) : null}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Daily active users</CardTitle>
            <CardDescription>Recently active patients</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="max-h-72 divide-y divide-[color:var(--line)] overflow-y-auto">
              {stats.dailyActiveUsers.map((u) => (
                <li key={u._id} className="flex min-h-14 items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <span className="truncate text-[15px] font-semibold text-[color:var(--ink)]">{u.name}</span>
                  <span className="shrink-0 text-[12px] font-medium tabular-nums text-[color:var(--ink-3)]">
                    {u.lastActive ? new Date(u.lastActive).toLocaleTimeString() : "—"}
                  </span>
                </li>
              ))}
              {!loading && stats.dailyActiveUsers.length === 0 ? (
                <li className="py-8 text-center text-[13px] font-medium text-[color:var(--ink-3)]">
                  No active users today
                </li>
              ) : null}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
