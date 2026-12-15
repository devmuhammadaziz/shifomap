"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { apiFetch } from "@/lib/api-client"
import { TextBold, TextItalic, Link21, TextUnderline, Send2 } from "iconsax-react"
import { toast } from "sonner"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

type BotUser = {
  chatId: number | null
  username: string | null
  role: string | null
  fullName: string | null
  lang: string
  clinicName: string | null
  active: boolean
  linkedAt: string | null
}

type Broadcast = {
  _id: string
  html: string
  status: string
  sentCount: number
  failedCount: number
  audience: number
  createdAt: string | null
}

export default function BotMessagesPage() {
  const editorRef = useRef<HTMLDivElement>(null)
  const [users, setUsers] = useState<BotUser[]>([])
  const [broadcasts, setBroadcasts] = useState<Broadcast[]>([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [usersRes, broadcastsRes] = await Promise.all([
        apiFetch(`/v1/notify-bot/users`),
        apiFetch(`/v1/notify-bot/broadcasts`),
      ])
      const usersJson = await usersRes.json().catch(() => null)
      const broadcastsJson = await broadcastsRes.json().catch(() => null)
      setUsers(usersRes.ok && usersJson?.success ? usersJson.data?.items ?? [] : [])
      setBroadcasts(broadcastsRes.ok && broadcastsJson?.success ? broadcastsJson.data?.items ?? [] : [])
    } catch {
      toast.error("Could not load bot users")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const format = (command: string) => {
    editorRef.current?.focus()
    if (command === "link") {
      const url = window.prompt("Link URL")
      if (!url) return
      document.execCommand("createLink", false, url)
      return
    }
    document.execCommand(command, false)
  }

  const send = async () => {
    const html = editorRef.current?.innerHTML?.trim() ?? ""
    const text = editorRef.current?.textContent?.trim() ?? ""
    if (!text) {
      toast.error("Write a message first")
      return
    }
    const active = users.filter((u) => u.active).length
    if (!window.confirm(`Send this message to ${active} connected bot users?`)) return
    setSending(true)
    try {
      const res = await apiFetch(`/v1/notify-bot/broadcasts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ html }),
      })
      const json = await res.json().catch(() => null)
      if (!res.ok || !json?.success) throw new Error(json?.error || "Send failed")
      if (editorRef.current) editorRef.current.innerHTML = ""
      toast.success(`Queued for ${json.data?.audience ?? active} users`)
      await load()
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setSending(false)
    }
  }

  const activeCount = users.filter((u) => u.active).length

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-h1 text-[color:var(--ink)]">Bot messages</h1>
        <p className="mt-1 text-[14px] text-[color:var(--ink-2)] sm:text-[15px]">
          One message goes to everyone connected to the clinic notification bot. Doctors and clinic owners are included.
        </p>
      </div>

      <Card>
        <CardHeader className="p-4 sm:p-6">
          <CardTitle>Write a message</CardTitle>
          <p className="text-sm text-muted-foreground">{activeCount} connected users will receive it</p>
        </CardHeader>
        <CardContent className="space-y-3 p-4 pt-0 sm:p-6 sm:pt-0">
          <div className="flex gap-1">
            <Button type="button" variant="outline" size="icon" onClick={() => format("bold")} aria-label="Bold">
              <TextBold size={16} color="currentColor" variant="Linear" />
            </Button>
            <Button type="button" variant="outline" size="icon" onClick={() => format("italic")} aria-label="Italic">
              <TextItalic size={16} color="currentColor" variant="Linear" />
            </Button>
            <Button type="button" variant="outline" size="icon" onClick={() => format("underline")} aria-label="Underline">
              <TextUnderline size={16} color="currentColor" variant="Linear" />
            </Button>
            <Button type="button" variant="outline" size="icon" onClick={() => format("link")} aria-label="Link">
              <Link21 size={16} color="currentColor" variant="Linear" />
            </Button>
          </div>
          <div
            ref={editorRef}
            contentEditable
            role="textbox"
            aria-label="Message"
            data-placeholder="Write the announcement..."
            className="min-h-40 rounded-lg border border-[color:var(--line)] bg-white px-3 py-2 text-sm text-[color:var(--ink)] focus:outline-none focus:ring-2 focus:ring-[color:var(--blue)] empty:before:text-[color:var(--ink-3)] empty:before:content-[attr(data-placeholder)]"
          />
          <Button onClick={() => void send()} disabled={sending || activeCount === 0}>
            <Send2 size={16} color="currentColor" variant="Linear" className="mr-2" />
            {sending ? "Sending..." : `Send to ${activeCount} users`}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Connected accounts</CardTitle>
          <p className="text-sm text-muted-foreground">{loading ? "Loading..." : `${users.length} joined`}</p>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Clinic</TableHead>
                  <TableHead>Language</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Joined</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={`${user.chatId}-${user.role}`}>
                    <TableCell>
                      <div className="font-medium text-[color:var(--ink)]">{user.fullName || "—"}</div>
                      <div className="text-xs text-[color:var(--ink-3)]">{user.username ? `@${user.username}` : user.chatId}</div>
                    </TableCell>
                    <TableCell className="capitalize">{user.role || "—"}</TableCell>
                    <TableCell>{user.clinicName || "—"}</TableCell>
                    <TableCell className="uppercase">{user.lang}</TableCell>
                    <TableCell>{user.active ? "Connected" : "Disconnected"}</TableCell>
                    <TableCell>{user.linkedAt ? new Date(user.linkedAt).toLocaleString() : "—"}</TableCell>
                  </TableRow>
                ))}
                {!loading && users.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-[color:var(--ink-3)]">
                      Nobody has connected the notification bot yet.
                    </TableCell>
                  </TableRow>
                ) : null}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent sends</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {broadcasts.length === 0 ? <p className="text-sm text-[color:var(--ink-3)]">No messages sent yet.</p> : null}
          {broadcasts.map((item) => (
            <div key={item._id} className="rounded-lg border border-[color:var(--line)] p-3">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-[color:var(--ink-3)]">
                <span className="rounded-full bg-[color:var(--canvas)] px-2 py-0.5 font-medium uppercase text-[color:var(--ink-2)]">{item.status}</span>
                <span>{item.sentCount} sent</span>
                <span>{item.failedCount} failed</span>
                <span>{item.createdAt ? new Date(item.createdAt).toLocaleString() : ""}</span>
              </div>
              <div className="text-sm text-[color:var(--ink)]" dangerouslySetInnerHTML={{ __html: item.html }} />
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
