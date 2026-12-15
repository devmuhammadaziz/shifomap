"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { apiFetch } from "@/lib/api-client"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import Image from "next/image"
import { GalleryAdd, Heart, MessageCircle, Trash, Edit2, Add, CloseCircle, SearchNormal1, Messages1, Refresh } from "iconsax-react"

type Post = {
  _id: string
  imageUrl: string
  imageUrls?: string[]
  caption: string
  tags: string[]
  likesCount: number
  commentsCount: number
  createdAt: string
}

type AdminComment = {
  _id: string
  postId: string
  patientId: string
  patientName: string | null
  patientAvatar: string | null
  patientPhone?: string | null
  text: string
  createdAt: string
}

function commentDisplayName(c: AdminComment): string {
  const name = c.patientName?.trim()
  if (name) return name
  const phone = c.patientPhone?.trim()
  if (phone) return phone
  return "User"
}

function timeAgoShort(iso: string): string {
  const then = new Date(iso).getTime()
  if (Number.isNaN(then)) return ""
  const diffSec = Math.max(1, Math.floor((Date.now() - then) / 1000))
  if (diffSec < 60) return "just now"
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d`
  return new Date(iso).toLocaleDateString()
}

function resolveUrl(url: string): string {
  if (!url) return ""
  if (/^https?:\/\//i.test(url)) return url
  if (url.startsWith("/v1/")) return `/api/proxy${url}`
  if (url.startsWith("/")) return url
  return url
}

export default function PostsAdminPage() {
  const [items, setItems] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [editing, setEditing] = useState<Post | null>(null)
  const [viewingComments, setViewingComments] = useState<Post | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const headers: HeadersInit = {}
      const res = await apiFetch(`/v1/posts?limit=50`, { headers })
      const json = await res.json()
      if (!res.ok || !json?.success) {
        toast.error(json?.error ?? "Failed to load posts")
        setItems([])
        return
      }
      setItems(json.data?.items ?? [])
    } catch {
      toast.error("Failed to load posts")
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  const onDelete = async (id: string) => {
    if (!confirm("Delete this post?")) return
    await apiFetch(`/v1/posts/${id}`, {
      method: "DELETE",
      
    })
    await load()
  }

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="mb-2 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-h1 text-[color:var(--ink)]">Posts</h1>
          <p className="mt-1 text-sm text-[color:var(--ink-3)]">Feed posts shown in mobile app</p>
        </div>
        <Button className="w-full sm:w-auto" onClick={() => setCreating(true)}>
          <Add size={16} color="currentColor" variant="Linear" className="mr-2" />
          New post
        </Button>
      </div>

      {loading ? (
        <div className="text-[color:var(--ink-3)] text-center py-16">Loading...</div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[color:var(--line)] p-16 text-center">
          <GalleryAdd size={40} color="currentColor" variant="Linear" className="text-[color:var(--ink-3)] mx-auto mb-3" />
          <p className="text-[color:var(--ink-2)] font-medium">No posts yet</p>
          <p className="text-sm text-[color:var(--ink-3)] mt-1">Create your first post for the mobile feed</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((p) => (
            <div key={p._id} className="relative bg-white rounded-2xl border border-[color:var(--line)] overflow-hidden hover:shadow-md transition-shadow">
              <div className="relative w-full aspect-square">
                <Image
                  src={resolveUrl(p.imageUrls?.[0] || p.imageUrl)}
                  alt=""
                  fill
                  unoptimized
                  className="object-cover"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                />
              </div>
              {(p.imageUrls?.length ?? 0) > 1 ? (
                <div className="absolute right-2 top-2 bg-black/65 text-white text-[11px] px-2 py-1 rounded-full">
                  {p.imageUrls!.length} photos
                </div>
              ) : null}
              <div className="p-4">
                {p.tags?.length ? (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {p.tags.slice(0, 4).map((t) => (
                      <span key={t} className="px-2 py-0.5 rounded-full bg-[color:var(--canvas)] text-[color:var(--ink-2)] text-[11px] font-medium">
                        #{t}
                      </span>
                    ))}
                  </div>
                ) : null}
                {p.caption ? (
                  <p className="text-sm text-[color:var(--ink-2)] line-clamp-2">{p.caption}</p>
                ) : (
                  <p className="text-sm text-[color:var(--ink-3)] italic">No caption</p>
                )}
                <div className="flex items-center gap-4 mt-3 text-xs text-[color:var(--ink-3)]">
                  <span className="inline-flex items-center gap-1">
                    <Heart size={14} color="currentColor" variant="Linear" />
                    {p.likesCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => setViewingComments(p)}
                    className="inline-flex items-center gap-1 text-[color:var(--ink-3)] hover:text-blue-600 transition-colors"
                    title="View comments"
                  >
                    <MessageCircle size={14} color="currentColor" variant="Linear" />
                    {p.commentsCount}
                  </button>
                  <span className="ml-auto">{new Date(p.createdAt).toLocaleDateString()}</span>
                </div>
                <div className="flex gap-2 mt-3">
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => setEditing(p)}>
                    <Edit2 size={14} color="currentColor" variant="Linear" className="mr-1.5" />
                    Edit
                  </Button>
                  <Button variant="outline" size="sm" className="flex-1" onClick={() => setViewingComments(p)}>
                    <Messages1 size={14} color="currentColor" variant="Linear" className="mr-1.5" />
                    Comments
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => onDelete(p._id)}>
                    <Trash size={14} color="#E11D48" variant="Linear" />
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {creating || editing ? (
        <PostEditor
          existing={editing}
          onClose={() => {
            setCreating(false)
            setEditing(null)
          }}
          onSaved={() => {
            setCreating(false)
            setEditing(null)
            load()
          }}
        />
      ) : null}

      {viewingComments ? (
        <CommentsViewer
          post={viewingComments}
          onClose={() => setViewingComments(null)}
          onCommentDeleted={() => {
            setItems((arr) =>
              arr.map((p) =>
                p._id === viewingComments._id
                  ? { ...p, commentsCount: Math.max(0, p.commentsCount - 1) }
                  : p,
              ),
            )
          }}
        />
      ) : null}
    </div>
  )
}

function CommentsViewer({
  post,
  onClose,
  onCommentDeleted
}: {
  post: Post
  onClose: () => void
  onCommentDeleted: () => void
}) {
  const [comments, setComments] = useState<AdminComment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [deletingId, setDeletingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await apiFetch(`/v1/posts/${post._id}/comments-admin?limit=500`, {
        
      })
      const json = await res.json()
      if (!res.ok || !json?.success) throw new Error(json?.error ?? "Failed to load")
      setComments(json.data ?? [])
    } catch (e) {
      setError((e as Error).message)
      setComments([])
    } finally {
      setLoading(false)
    }
  }, [post._id])

  useEffect(() => {
    load()
  }, [load])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return comments
    return comments.filter((c) => {
      const name = (c.patientName ?? "").toLowerCase()
      const phone = (c.patientPhone ?? "").toLowerCase()
      const text = c.text.toLowerCase()
      return name.includes(q) || phone.includes(q) || text.includes(q)
    })
  }, [comments, search])

  const onDelete = async (commentId: string) => {
    if (!confirm("Delete this comment? This cannot be undone.")) return
    setDeletingId(commentId)
    try {
      const res = await apiFetch(`/v1/posts/${post._id}/comments/${commentId}`,
        {
          method: "DELETE",
          
        },
      )
      const json = await res.json()
      if (!res.ok || !json?.success) throw new Error(json?.error ?? "Failed to delete")
      setComments((arr) => arr.filter((c) => c._id !== commentId))
      onCommentDeleted()
    } catch (e) {
      alert((e as Error).message)
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-[calc(100vw-2rem)] max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-[color:var(--line)] gap-4">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            <Image
              src={resolveUrl(post.imageUrls?.[0] || post.imageUrl)}
              alt=""
              width={48}
              height={48}
              unoptimized
              className="w-12 h-12 rounded-lg object-cover bg-[color:var(--canvas)] flex-shrink-0"
            />
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-semibold text-[color:var(--ink)] truncate">
                Comments · {comments.length}
              </h2>
              <p className="text-xs text-[color:var(--ink-3)] truncate">
                {post.caption?.trim() ? post.caption : "No caption"}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[color:var(--canvas)] flex-shrink-0">
            <CloseCircle size={20} color="currentColor" variant="Linear" className="text-[color:var(--ink-3)]" />
          </button>
        </div>

        {/* Search */}
        <div className="p-4 border-b border-[color:var(--line)] bg-[color:var(--canvas)]">
          <div className="relative">
            <SearchNormal1 size={16} color="currentColor" variant="Linear" className="absolute left-3 top-1/2 -translate-y-1/2 text-[color:var(--ink-3)] pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by user name, phone or comment text..."
              className="w-full h-10 pl-9 pr-9 rounded-lg border border-[color:var(--line)] bg-white text-sm outline-none focus:ring-2 focus:ring-[color:var(--blue)]"
            />
            {search ? (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-[color:var(--canvas)]"
              >
                <CloseCircle size={16} color="currentColor" variant="Linear" className="text-[color:var(--ink-3)]" />
              </button>
            ) : null}
          </div>
          {search ? (
            <p className="text-xs text-[color:var(--ink-3)] mt-2">
              Showing {filtered.length} of {comments.length}
            </p>
          ) : null}
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-16 text-[color:var(--ink-3)]">
              <Refresh size={20} color="currentColor" variant="Linear" className="animate-spin mr-2" />
              Loading comments...
            </div>
          ) : error ? (
            <div className="text-center py-16">
              <p className="text-rose-600 text-sm">{error}</p>
              <button
                onClick={load}
                className="mt-2 text-sm text-blue-600 font-medium hover:underline"
              >
                Try again
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 px-6">
              <Messages1 size={40} color="currentColor" variant="Linear" className="text-[color:var(--ink-3)] mx-auto mb-3" />
              <p className="text-[color:var(--ink-2)] font-medium">
                {comments.length === 0 ? "No comments yet" : "No matching comments"}
              </p>
              {comments.length === 0 ? (
                <p className="text-sm text-[color:var(--ink-3)] mt-1">
                  Comments from users will appear here
                </p>
              ) : (
                <p className="text-sm text-[color:var(--ink-3)] mt-1">Try a different search term</p>
              )}
            </div>
          ) : (
            <ul className="divide-y divide-[color:var(--line)]">
              {filtered.map((c) => {
                const name = commentDisplayName(c)
                const initial = (name[0] ?? "?").toUpperCase()
                const avatar = c.patientAvatar ? resolveUrl(c.patientAvatar) : null
                const isDeleting = deletingId === c._id
                return (
                  <li key={c._id} className="flex items-start gap-3 p-4 hover:bg-[color:var(--canvas)] transition-colors">
                    {avatar ? (
                      <Image
                        src={avatar}
                        alt=""
                        width={36}
                        height={36}
                        unoptimized
                        className="w-9 h-9 rounded-full object-cover bg-[color:var(--canvas)] flex-shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-[color:var(--blue)] flex items-center justify-center flex-shrink-0">
                        <span className="text-white text-sm font-bold">{initial}</span>
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-[color:var(--ink)] truncate">
                          {name}
                        </span>
                        {c.patientPhone && c.patientName ? (
                          <span className="text-xs text-[color:var(--ink-3)]">{c.patientPhone}</span>
                        ) : null}
                        <span className="text-xs text-[color:var(--ink-3)]">{timeAgoShort(c.createdAt)}</span>
                      </div>
                      <p className="text-sm text-[color:var(--ink-2)] mt-1 break-words whitespace-pre-wrap">
                        {c.text}
                      </p>
                    </div>
                    <button
                      onClick={() => onDelete(c._id)}
                      disabled={isDeleting}
                      className="p-2 rounded-lg text-[color:var(--ink-3)] hover:text-rose-600 hover:bg-rose-50 disabled:opacity-50 transition-colors flex-shrink-0"
                      title="Delete comment"
                    >
                      {isDeleting ? (
                        <Refresh size={16} color="currentColor" variant="Linear" className="animate-spin" />
                      ) : (
                        <Trash size={16} color="currentColor" variant="Linear" />
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

function PostEditor({
  existing,
  onClose,
  onSaved
}: {
  existing: Post | null
  onClose: () => void
  onSaved: () => void
}) {
  const [imageUrls, setImageUrls] = useState<string[]>(
    existing?.imageUrls?.length ? existing.imageUrls : existing?.imageUrl ? [existing.imageUrl] : []
  )
  const [caption, setCaption] = useState(existing?.caption ?? "")
  const [tagsText, setTagsText] = useState((existing?.tags ?? []).join(", "))
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const onPickFile = async (file: File) => {
    if (file.size > 15 * 1024 * 1024) {
      setError("File is too large (maximum 15MB)")
      return
    }
    setUploading(true)
    setError(null)
    try {
      const fd = new FormData()
      fd.append("file", file)
      const res = await apiFetch(`/v1/files`, {
        method: "POST",
        
        body: fd,
      })
      if (!res.ok) {
        if (res.status === 413) {
          throw new Error("File is too large for server (max 15MB)")
        }
        const text = await res.text().catch(() => "")
        try {
          const json = JSON.parse(text)
          throw new Error(json?.error ?? "Upload failed")
        } catch {
          throw new Error(`Upload failed (${res.status})`)
        }
      }
      const json = await res.json()
      if (!json?.success) {
        throw new Error(json?.error ?? "Upload failed")
      }
      setImageUrls((arr) => {
        if (arr.length >= 10) return arr
        return [...arr, json.data.url]
      })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setUploading(false)
    }
  }

  const save = async () => {
    if (!imageUrls.length) {
      setError("At least one image is required")
      return
    }
    setSaving(true)
    setError(null)
    try {
      const body = {
        imageUrls: imageUrls.slice(0, 10),
        caption: caption.trim(),
        tags: tagsText
          .split(",")
          .map((t) => t.trim().replace(/^#/, ""))
          .filter(Boolean),
      }
      const res = await apiFetch(`/v1/posts${existing ? `/${existing._id}` : ""}`, {
        method: existing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json", },
        body: JSON.stringify(body),
      })
      const json = await res.json()
      if (!res.ok || !json?.success) throw new Error(json?.error ?? "Save failed")
      onSaved()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-[calc(100vw-2rem)] max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-[color:var(--line)]">
          <h2 className="text-lg font-semibold text-[color:var(--ink)]">{existing ? "Edit post" : "New post"}</h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[color:var(--canvas)]">
            <CloseCircle size={20} color="currentColor" variant="Linear" className="text-[color:var(--ink-3)]" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="text-sm font-medium text-[color:var(--ink-2)] block mb-2">Images (up to 10)</label>
            {imageUrls.length ? (
              <div className="grid grid-cols-3 gap-2 mb-2">
                {imageUrls.map((u, i) => (
                  <div key={`${u}-${i}`} className="relative rounded-xl overflow-hidden border border-[color:var(--line)] aspect-square">
                    <Image src={resolveUrl(u)} alt="" fill unoptimized className="object-cover" sizes="160px" />
                    <button
                      onClick={() => setImageUrls((arr) => arr.filter((_, idx) => idx !== i))}
                      className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1 hover:bg-black/80"
                    >
                      <CloseCircle size={12} color="currentColor" variant="Linear" />
                    </button>
                  </div>
                ))}
                {imageUrls.length < 10 ? (
                  <button
                    onClick={() => fileRef.current?.click()}
                    disabled={uploading}
                    className="aspect-square rounded-xl border-2 border-dashed border-[color:var(--line)] flex items-center justify-center text-[color:var(--ink-3)] hover:border-[color:var(--ink-3)] hover:bg-[color:var(--canvas)] disabled:opacity-50"
                  >
                    <GalleryAdd size={24} color="currentColor" variant="Linear" />
                  </button>
                ) : null}
              </div>
            ) : (
              <button
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="w-full aspect-square rounded-xl border-2 border-dashed border-[color:var(--line)] flex flex-col items-center justify-center gap-2 text-[color:var(--ink-3)] hover:border-[color:var(--ink-3)] hover:bg-[color:var(--canvas)] disabled:opacity-50"
              >
                <GalleryAdd size={32} color="currentColor" variant="Linear" />
                <span className="text-sm font-medium">
                  {uploading ? "Uploading..." : "Click to upload image(s)"}
                </span>
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) onPickFile(f)
                e.target.value = ""
              }}
            />
            <p className="text-xs text-[color:var(--ink-3)] mt-1">{imageUrls.length}/10 images selected</p>
          </div>

          <div>
            <label className="text-sm font-medium text-[color:var(--ink-2)] block mb-2">Caption</label>
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Write something..."
              rows={4}
              className="w-full rounded-lg border border-[color:var(--line)] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[color:var(--blue)] resize-none"
              maxLength={2000}
            />
          </div>

          <div>
            <label className="text-sm font-medium text-[color:var(--ink-2)] block mb-2">Tags (comma-separated)</label>
            <input
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder="health, wellness, tips"
              className="w-full h-10 rounded-lg border border-[color:var(--line)] px-3 text-sm outline-none focus:ring-2 focus:ring-[color:var(--blue)]"
            />
          </div>

          {error ? <p className="text-sm text-rose-600">{error}</p> : null}
        </div>

        <div className="flex gap-2 p-5 border-t border-[color:var(--line)]">
          <Button variant="outline" onClick={onClose} className="flex-1" disabled={saving}>
            Cancel
          </Button>
          <Button onClick={save} className="flex-1" disabled={saving || uploading}>
            {saving ? "Saving..." : existing ? "Save changes" : "Publish"}
          </Button>
        </div>
      </div>
    </div>
  )
}
