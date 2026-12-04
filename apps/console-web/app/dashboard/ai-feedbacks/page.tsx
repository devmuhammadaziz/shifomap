"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Cookies from "js-cookie"
import Link from "next/link"
import { toast } from "sonner"
import { getApiUrl } from "@/lib/api"
import { MessageSquare, Star } from "lucide-react"

type ConversationListItem = {
  _id: string
  patientName: string | null
  patientPhone: string | null
  title: string
  updatedAt: string
  feedbackStatus: "none" | "rated" | "dismissed"
  feedbackRating: number | null
  messagesCount: number
  lastMessage: string | null
}

export default function AiFeedbacksPage() {
  const apiUrl = getApiUrl()
  const token = useMemo(() => Cookies.get("console_auth_token") || null, [])
  const [items, setItems] = useState<ConversationListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [feedbackFilter, setFeedbackFilter] = useState<"all" | "rated" | "dismissed" | "none">("all")

  const load = useCallback(async () => {
    if (!token) return
    setLoading(true)
    try {
      const res = await fetch(`${apiUrl}/v1/ai-chat/admin/conversations?limit=80&feedback=${feedbackFilter}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json()
      if (!res.ok || !json?.success) {
        toast.error(json?.error ?? "Failed to load AI feedbacks")
        setItems([])
        return
      }
      setItems(json.data?.items ?? [])
    } catch {
      toast.error("Failed to load AI feedbacks")
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [apiUrl, feedbackFilter, token])

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-h1 text-[color:var(--ink)]">AI Feedbacks</h1>
          <p className="text-sm text-[color:var(--ink-3)] mt-1">All AI conversations + user ratings or dismisses</p>
        </div>
        <select
          value={feedbackFilter}
          onChange={(e) => setFeedbackFilter(e.target.value as "all" | "rated" | "dismissed" | "none")}
          className="h-12 w-full sm:w-auto rounded-2xl border-[1.5px] border-[color:var(--line)] px-4 text-[15px] bg-white"
        >
          <option value="all">All</option>
          <option value="rated">Rated only</option>
          <option value="dismissed">Dismissed only</option>
          <option value="none">No feedback yet</option>
        </select>
      </div>

      {loading ? (
        <div className="text-center text-[color:var(--ink-3)] py-16">Loading...</div>
      ) : items.length === 0 ? (
        <div className="bg-white border border-[color:var(--line)] rounded-2xl p-16 text-center">
          <MessageSquare className="h-10 w-10 text-[color:var(--ink-3)] mx-auto mb-3" />
          <p className="text-[color:var(--ink-2)] font-medium">No AI conversations yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <Link
              key={item._id}
              href={`/dashboard/ai-feedbacks/${item._id}`}
              className="block rounded-2xl border border-[color:var(--line)] bg-white p-4 hover:shadow-sm transition-shadow"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[color:var(--canvas)] font-semibold text-[color:var(--ink-2)]">
                    {(item.patientName?.[0] ?? "U").toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-[color:var(--ink)]">
                        {item.patientName || "Unknown user"}
                      </p>
                      <span className="text-xs text-[color:var(--ink-3)]">{item.patientPhone || "-"}</span>
                    </div>
                    <p className="mt-0.5 truncate text-sm text-[color:var(--ink-2)]">{item.title}</p>
                    <p className="mt-1 truncate text-xs text-[color:var(--ink-3)]">
                      {item.lastMessage || "No messages yet"}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center justify-between gap-3 sm:flex-col sm:items-end sm:text-right">
                  <span className="text-xs text-[color:var(--ink-3)]">
                    {new Date(item.updatedAt).toLocaleString()}
                  </span>
                  <div>
                    {item.feedbackStatus === "rated" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">
                        <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                        {item.feedbackRating ?? 0}/5
                      </span>
                    ) : item.feedbackStatus === "dismissed" ? (
                      <span className="rounded-full bg-[color:var(--canvas)] px-2 py-1 text-xs font-medium text-[color:var(--ink-2)]">
                        Closed by user
                      </span>
                    ) : (
                      <span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700">
                        Awaiting feedback
                      </span>
                    )}
                    <p className="mt-1 text-xs text-[color:var(--ink-3)]">{item.messagesCount} messages</p>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
