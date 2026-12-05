import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft2,
  DocumentText1,
  ExportSquare,
  Heart,
  MessageText1,
  Send2,
} from 'iconsax-react'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui'
import {
  addPostComment,
  getPostById,
  listPostComments,
  togglePostLike,
  type FeedPost,
  type PostComment,
} from '@/lib/api'
import { cn } from '@/lib/cn'

function relativeTime(iso: string) {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return ''
  const diff = Math.max(0, Date.now() - t)
  const sec = Math.floor(diff / 1000)
  if (sec < 45) return 'hozir'
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min} daqiqa`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr} soat`
  const day = Math.floor(hr / 24)
  if (day < 7) return `${day} kun`
  const d = new Date(t)
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`
}

function formatCount(n: number) {
  if (n < 1000) return String(n)
  return `${(n / 1000).toFixed(1).replace('.0', '')} ming`
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase() || '?'
}

export function PostDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [post, setPost] = useState<FeedPost | null>(null)
  const [comments, setComments] = useState<PostComment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)

  const load = useCallback(async () => {
    if (!id) return
    setLoading(true)
    setError(false)
    try {
      const [p, c] = await Promise.all([getPostById(id), listPostComments(id)])
      setPost(p)
      setComments(c)
    } catch {
      setPost(null)
      setComments([])
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    void load()
  }, [load])

  const onLike = async () => {
    if (!post) return
    const nextLiked = !post.likedByMe
    const prev = post
    setPost({
      ...post,
      likedByMe: nextLiked,
      likesCount: nextLiked ? post.likesCount + 1 : Math.max(0, post.likesCount - 1),
    })
    try {
      await togglePostLike(post._id, nextLiked)
    } catch {
      setPost(prev)
    }
  }

  const onShare = async () => {
    if (!post) return
    const url = window.location.href
    const shareText = post.caption || 'ShifoYoʻl yangiligi'
    try {
      if (navigator.share) {
        await navigator.share({ title: 'ShifoYoʻl', text: shareText, url })
        return
      }
    } catch {
      /* fall through */
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${url}`)
    } catch {
      /* noop */
    }
  }

  const onComment = async (e: FormEvent) => {
    e.preventDefault()
    const trimmed = text.trim()
    if (!trimmed || !post || sending) return
    setSending(true)
    try {
      const created = await addPostComment(post._id, trimmed)
      setComments((prev) => [...prev, created])
      setPost((p) => (p ? { ...p, commentsCount: p.commentsCount + 1 } : p))
      setText('')
    } catch {
      /* keep draft */
    } finally {
      setSending(false)
    }
  }

  const images = post
    ? (post.imageUrls?.length ? post.imageUrls : post.imageUrl ? [post.imageUrl] : []).filter(Boolean)
    : []

  return (
    <div className="min-h-dvh bg-[color:var(--canvas)] text-[color:var(--ink)]">
      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-[color:var(--line)] bg-[color:var(--canvas)]/90 px-4 backdrop-blur-xl">
        <button
          type="button"
          aria-label="Orqaga"
          onClick={() => navigate(-1)}
          className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] transition active:scale-94 active:bg-[color:var(--blue)] sy-ring"
        >
          <ArrowLeft2 size={18} color="var(--ink)" variant="Linear" />
        </button>
        <h1 className="text-[18px] font-semibold tracking-[-0.02em]">Post</h1>
      </header>

      {loading ? (
        <div className="space-y-3 px-4 py-4">
          <div className="flex gap-3">
            <Skeleton className="h-11 w-11 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          </div>
          <Skeleton className="h-52 w-full rounded-2xl" />
        </div>
      ) : error || !post ? (
        <div className="px-4 py-8">
          <ErrorState onRetry={() => void load()} />
        </div>
      ) : (
        <>
          <article className="border-b border-[color:var(--line)] px-4 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[color:var(--blue)]">
                <DocumentText1 size={22} color="#fff" variant="Bulk" />
              </div>
              <div className="min-w-0">
                <p className="text-[16px] font-semibold text-[color:var(--ink)]">ShifoYoʻl</p>
                <p className="text-[14px] font-medium text-[color:var(--ink-3)]">@shifoyol</p>
              </div>
            </div>

            {post.caption ? (
              <p className="mt-3 whitespace-pre-wrap text-[17px] font-medium leading-[1.45] text-[color:var(--ink)]">
                {post.caption}
              </p>
            ) : null}

            {images.length > 0 ? (
              <div className="mt-3 overflow-hidden rounded-2xl border border-[color:var(--line)]">
                <img
                  src={images[0]}
                  alt=""
                  className="aspect-[16/10] w-full object-cover"
                />
              </div>
            ) : null}

            {post.tags?.length ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {post.tags.map((tag) => (
                  <span key={tag} className="text-[14px] font-semibold text-[color:var(--blue)]">
                    #{tag.replace(/^#/, '')}
                  </span>
                ))}
              </div>
            ) : null}

            <p className="mt-3 text-[14px] font-medium text-[color:var(--ink-3)]">
              {relativeTime(post.createdAt)}
            </p>

            <div className="mt-3 flex gap-5 border-y border-[color:var(--line)] py-3 text-[14px] font-semibold text-[color:var(--ink)]">
              <span>
                <span className="tabular-nums">{formatCount(post.likesCount)}</span>{' '}
                <span className="font-medium text-[color:var(--ink-3)]">layk</span>
              </span>
              <span>
                <span className="tabular-nums">{formatCount(post.commentsCount)}</span>{' '}
                <span className="font-medium text-[color:var(--ink-3)]">izoh</span>
              </span>
            </div>

            <div className="flex items-center justify-around py-1">
              <button
                type="button"
                aria-label="Izoh"
                className="flex h-11 w-11 items-center justify-center rounded-full text-[color:var(--ink-3)] transition hover:bg-[color:var(--blue)]/10 hover:text-[color:var(--blue)] sy-ring"
                onClick={() => document.getElementById('comment-input')?.focus()}
              >
                <MessageText1 size={20} color="currentColor" variant="Linear" />
              </button>
              <button
                type="button"
                aria-label={post.likedByMe ? 'Unlike' : 'Like'}
                onClick={() => void onLike()}
                className={cn(
                  'flex h-11 w-11 items-center justify-center rounded-full transition hover:bg-[#F91880]/10 sy-ring',
                  post.likedByMe ? 'text-[#F91880]' : 'text-[color:var(--ink-3)]'
                )}
              >
                <Heart
                  size={20}
                  color={post.likedByMe ? '#F91880' : 'currentColor'}
                  variant={post.likedByMe ? 'Bulk' : 'Linear'}
                />
              </button>
              <button
                type="button"
                aria-label="Ulashish"
                onClick={() => void onShare()}
                className="flex h-11 w-11 items-center justify-center rounded-full text-[color:var(--ink-3)] transition hover:bg-[color:var(--blue)]/10 hover:text-[color:var(--blue)] sy-ring"
              >
                <ExportSquare size={20} color="currentColor" variant="Linear" />
              </button>
            </div>
          </article>

          <section className="pb-24">
            <p className="border-b border-[color:var(--line)] px-4 py-3 text-[14px] font-semibold text-[color:var(--ink)]">
              Izohlar
            </p>
            {comments.length === 0 ? (
              <div className="px-4 py-6">
                <EmptyState
                  title="Hali izoh yoʻq"
                  caption="Birinchi boʻlib fikr qoldiring."
                />
              </div>
            ) : (
              <ul className="divide-y divide-[color:var(--line)]">
                {comments.map((c) => (
                  <li key={c._id} className="flex gap-3 px-4 py-3.5">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[color:var(--blue)]/10 text-[12px] font-semibold text-[color:var(--blue)]">
                      {c.patientAvatar ? (
                        <img
                          src={c.patientAvatar}
                          alt=""
                          className="h-full w-full rounded-full object-cover"
                        />
                      ) : (
                        initials(c.patientName || 'B')
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-1.5">
                        <span className="text-[14px] font-semibold text-[color:var(--ink)]">
                          {c.patientName || 'Bemor'}
                        </span>
                        <span className="text-[12px] font-medium text-[color:var(--ink-3)]">
                          · {relativeTime(c.createdAt)}
                        </span>
                      </div>
                      <p className="mt-0.5 whitespace-pre-wrap text-[14px] font-medium leading-relaxed text-[color:var(--ink)]">
                        {c.text}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <form
            onSubmit={(e) => void onComment(e)}
            className="fixed bottom-0 left-0 right-0 z-30 border-t border-[color:var(--line)] bg-[color:var(--canvas)]/95 px-3 py-2 backdrop-blur-xl"
            style={{ paddingBottom: 'max(10px, env(safe-area-inset-bottom))' }}
          >
            <div className="mx-auto flex max-w-lg items-center gap-2">
              <input
                id="comment-input"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={500}
                placeholder="Izoh yozing…"
                className="h-11 min-w-0 flex-1 rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--card)] px-4 text-[14px] font-medium text-[color:var(--ink)] outline-none placeholder:text-[color:var(--ink-3)] focus:border-[color:var(--blue)]"
              />
              <button
                type="submit"
                disabled={!text.trim() || sending}
                aria-label="Yuborish"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[color:var(--blue)] text-white transition active:scale-95 disabled:opacity-40 sy-ring"
              >
                <Send2 size={18} color="#fff" variant="Linear" />
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  )
}
