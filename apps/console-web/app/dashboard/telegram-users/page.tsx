"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Cookies from "js-cookie"
import { SearchNormal1, Send2 } from "iconsax-react"
import { getApiUrl } from "@/lib/api"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { PageHeader } from "@/components/page-header"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  DesktopTableShell,
  MobileCard,
  MobileList,
  MobileRow,
} from "@/components/mobile-list"

type TelegramUserItem = {
  _id: string
  tgChatId: number | string | null
  name: string | null
  phoneNumber: string | null
  aiBonusBank: number
  aiQuestionsTotal: number
  aiUsedToday: number
  aiUsedTodayDate: string | null
  messagesCount: number
  updatedAt: string | null
}

export default function TelegramUsersPage() {
  const apiUrl = getApiUrl()
  const token = useMemo(() => Cookies.get("console_auth_token") || null, [])
  const [search, setSearch] = useState("")
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<TelegramUserItem[]>([])

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const qs = new URLSearchParams({ search: search.trim() })
      const res = await fetch(`${apiUrl}/v1/users/telegram?${qs.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json()
      setItems(res.ok && json?.success ? json.data?.items ?? [] : [])
    } catch {
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [apiUrl, search, token])

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeader title="Telegram Users" description="Users from telegram_users collection" />

      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle>Search</CardTitle>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-sm">
              <SearchNormal1
                size={18}
                color="var(--ink-3)"
                variant="Linear"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              />
              <Input
                className="pl-10"
                placeholder="Search name, phone, chat id..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <Button variant="outline" className="w-full sm:w-auto" onClick={load}>
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle>List</CardTitle>
          <p className="text-sm text-muted-foreground">
            {loading ? "Loading..." : `${items.length} users`}
          </p>
        </CardHeader>
        <CardContent className="p-4 pt-0 sm:p-6 sm:pt-0">
          <MobileList empty={!loading ? "No telegram users found" : "Loading…"}>
            {items.map((u) => (
              <MobileCard key={u._id}>
                <div className="mb-2 flex items-center gap-2">
                  <Send2 size={16} color="var(--blue)" variant="Linear" />
                  <p className="text-[16px] font-semibold text-[color:var(--ink)]">{u.name || "—"}</p>
                </div>
                <MobileRow label="Chat ID" value={u.tgChatId ?? "—"} mono />
                <MobileRow label="Phone" value={u.phoneNumber || "—"} />
                <MobileRow label="Messages" value={u.messagesCount} />
                <MobileRow label="AI total" value={u.aiQuestionsTotal} />
                <MobileRow label="AI today" value={u.aiUsedToday} />
                <MobileRow label="Bonus" value={u.aiBonusBank} />
                <MobileRow
                  label="Updated"
                  value={u.updatedAt ? new Date(u.updatedAt).toLocaleString() : "—"}
                />
              </MobileCard>
            ))}
          </MobileList>

          <DesktopTableShell>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>ID</TableHead>
                  <TableHead>Chat ID</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Phone</TableHead>
                  <TableHead>Messages</TableHead>
                  <TableHead>AI Total</TableHead>
                  <TableHead>AI Today</TableHead>
                  <TableHead>Bonus Bank</TableHead>
                  <TableHead>Today Date</TableHead>
                  <TableHead>Updated</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((u) => (
                  <TableRow key={u._id}>
                    <TableCell className="font-mono text-xs">{u._id}</TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5">
                        <Send2 size={14} color="var(--blue)" variant="Linear" />
                        {u.tgChatId ?? "-"}
                      </span>
                    </TableCell>
                    <TableCell className="font-medium">{u.name || "-"}</TableCell>
                    <TableCell>{u.phoneNumber || "-"}</TableCell>
                    <TableCell>{u.messagesCount}</TableCell>
                    <TableCell>{u.aiQuestionsTotal}</TableCell>
                    <TableCell>{u.aiUsedToday}</TableCell>
                    <TableCell>{u.aiBonusBank}</TableCell>
                    <TableCell>{u.aiUsedTodayDate || "-"}</TableCell>
                    <TableCell>
                      {u.updatedAt ? new Date(u.updatedAt).toLocaleString() : "-"}
                    </TableCell>
                  </TableRow>
                ))}
                {!loading && items.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} className="py-10 text-center text-[color:var(--ink-3)]">
                      No telegram users found
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </DesktopTableShell>
        </CardContent>
      </Card>
    </div>
  )
}
