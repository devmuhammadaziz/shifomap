"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useParams, useRouter } from "next/navigation"
import Cookies from "js-cookie"
import { ArrowLeft, Star } from "lucide-react"
import { getApiUrl } from "@/lib/api"
import { Button } from "@/components/ui/button"

type Conversation = {
  _id: string
  patientName: string | null
  patientPhone: string | null
  title: string
  feedbackStatus: "none" | "rated" | "dismissed"
  feedbackRating: number | null
  feedbackText: string | null
  feedbackAt: string | null
  updatedAt: string
}

type Message = {
  _id: string
  role: "user" | "assistant"
  text: string
  createdAt: string
}

export default function AiFeedbackDetailPage() {
  const apiUrl = getApiUrl()
  const token = useMemo(() => Cookies.get("console_auth_token") || null, [])
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [conversation, setConversation] = useState<Conversation | null>(null)
  const [messages, setMessages] = useState<Message[]>([])

  const load = useCallback(async () => {
    if (!params.id || !token) return
    setLoading(true)
    try {
      const res = await fetch(`${apiUrl}/v1/ai-chat/admin/conversations/${params.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const json = await res.json()
      if (res.ok && json?.success) {
        setConversation(json.data.conversation ?? null)
        setMessages(json.data.messages ?? [])
      } else {
        setConversation(null)
        setMessages([])
      }
    } catch {
      setConversation(null)
      setMessages([])
    } finally {
      setLoading(false)
    }
  }, [apiUrl, params.id, token])

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button variant="outline" onClick={() => router.push("/dashboard/ai-feedbacks")}>
          <ArrowLeft className="h-4 w-4 mr-1.5" />
          Back
        </Button>
        <Button variant="outline" onClick={load}>
          Refresh
        </Button>
      </div>

      {loading ? (
        <div className="text-center text-[color:var(--ink-3)] py-16">Loading...</div>
      ) : !conversation ? (
        <div className="bg-white rounded-2xl border border-[color:var(--line)] p-16 text-center text-[color:var(--ink-3)]">Conversation not found</div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white border border-[color:var(--line)] rounded-2xl p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold text-[color:var(--ink)]">{conversation.title}</h1>
                <p className="text-sm text-[color:var(--ink-2)] mt-1">
                  {conversation.patientName || "Unknown"} · {conversation.patientPhone || "-"}
                </p>
                <p className="text-xs text-[color:var(--ink-3)] mt-1">
                  Last activity: {new Date(conversation.updatedAt).toLocaleString()}
                </p>
              </div>
              <div className="text-right">
                {conversation.feedbackStatus === "rated" ? (
                  <div className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-amber-50 text-amber-700 text-xs font-medium">
                    <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
                    {conversation.feedbackRating ?? 0}/5
                  </div>
                ) : conversation.feedbackStatus === "dismissed" ? (
                  <div className="inline-flex items-center px-2 py-1 rounded-full bg-[color:var(--canvas)] text-[color:var(--ink-2)] text-xs font-medium">
                    Closed by user
                  </div>
                ) : (
                  <div className="inline-flex items-center px-2 py-1 rounded-full bg-blue-50 text-blue-700 text-xs font-medium">
                    No feedback yet
                  </div>
                )}
                {conversation.feedbackText ? (
                  <p className="text-sm text-[color:var(--ink-2)] mt-2 max-w-xs">{conversation.feedbackText}</p>
                ) : null}
              </div>
            </div>
          </div>

          <div className="bg-white border border-[color:var(--line)] rounded-2xl p-4 md:p-5 space-y-3">
            {messages.map((msg) => (
              <div key={msg._id} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 ${
                    msg.role === "user"
                      ? "bg-[color:var(--ink)] text-white rounded-br-md"
                      : "bg-[color:var(--canvas)] text-[color:var(--ink)] border border-[color:var(--line)] rounded-bl-md"
                  }`}
                >
                  <p>{msg.text}</p>
                  <p className={`mt-1 text-[11px] ${msg.role === "user" ? "text-[color:var(--ink-3)]" : "text-[color:var(--ink-3)]"}`}>
                    {new Date(msg.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
            {messages.length === 0 ? <p className="text-[color:var(--ink-3)] text-center py-8">No messages</p> : null}
          </div>
        </div>
      )}
    </div>
  )
}
