import { useCallback, useEffect, useState, type MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  DocumentText1,
  ExportSquare,
  Heart,
  MessageText1,
  Refresh2,
  Repeat,
} from 'iconsax-react'
import { EmptyState, ErrorState, Skeleton, useToast } from '@/components/ui'
import { listPosts, togglePostLike, type FeedPost } from '@/lib/api'
import { cn } from '@/lib/cn'

function relativeTime(iso: string) {
  if (!iso) return ''
  const t = new Date(iso).getTime()
  if (Number.isNaN(t)) return ''
  const diff = Math.max(0, Date.now() - t)
  const sec = Math.floor(diff / 1000)
  if (sec < 45) return 'hozir'
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}d`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}s`
  const day = Math.floor(hr / 24)
  if (day < 7) return `${day}k`
  const d = new Date(t)
  const dd = String(d.getDate()).padStart(2, '0')
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  return `${dd}.${mm}`
}

function formatCount(n: number) {
  if (n < 1000) return String(n)
  if (n < 10_000) return `${(n / 1000).toFixed(1).replace('.0', '')} ming`
  return `${Math.round(n / 1000)} ming`
}

function FeedSkeleton() {
  return (
    <div className="divide-y divide-[color:var(--line)]">
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex gap-3 px-4 py-4">
          <Skeleton className="h-11 w-11 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="mt-2 h-44 w-full rounded-2xl" />
            <div className="flex gap-8 pt-2">
              <Skeleton className="h-4 w-10" />
              <Skeleton className="h-4 w-10" />
              <Skeleton className="h-4 w-10" />
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

function BrandAvatar() {
  return (
    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[color:var(--blue)] shadow-[0_0_0_1px_rgba(11,15,26,0.06)]">
      <DocumentText1 size={20} color="#fff" variant="Bulk" />
    </div>
  )
}

function ActionBtn({
  label,
  count,
  active,
  activeColor,
  hoverBg,
  onClick,
  children,
}: {
  label: string
  count?: number
  active?: boolean
  activeColor?: string
  hoverBg: string
  onClick?: (e: MouseEvent) => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        'group flex min-h-11 min-w-0 items-center gap-1.5 rounded-full py-1 pr-2 text-[13px] font-medium tabular-nums transition active:scale-95 sy-ring',
        active ? activeColor : 'text-[color:var(--ink-3)]'
      )}
    >
      <span
        className={cn(
          'flex h-9 w-9 items-center justify-center rounded-full transition-colors',
          hoverBg
        )}
      >
        {children}
      </span>
      {typeof count === 'number' && count > 0 ? (
        <span className={cn(active && activeColor)}>{formatCount(count)}</span>
      ) : null}
    </button>
  )
}

function PostRow({
  post,
  onOpen,
  onLike,
  onShare,
  onRepost,
}: {
  post: FeedPost
  onOpen: () => void
  onLike: () => void
  onShare: () => void
  onRepost: () => void
}) {
  const images = (post.imageUrls?.length ? post.imageUrls : post.imageUrl ? [post.imageUrl] : []).filter(
    Boolean
  )
  const tags = Array.isArray(post.tags) ? post.tags.filter(Boolean) : []

  return (
    <article className="border-b border-[color:var(--line)] transition-colors hover:bg-black/[0.02]">
      <div className="flex gap-3 px-4 py-3.5">
        <button type="button" className="shrink-0 self-start sy-ring" onClick={onOpen} aria-label="Profil">
          <BrandAvatar />
        </button>

        <div className="min-w-0 flex-1">
          <button type="button" className="w-full text-left sy-ring" onClick={onOpen}>
            <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
              <span className="text-[15px] font-semibold tracking-[-0.01em] text-[color:var(--ink)]">
                ShifoYoʻl
              </span>
              <span className="text-[13px] font-medium text-[color:var(--ink-3)]">@shifoyol</span>
              <span className="text-[13px] text-[color:var(--ink-3)]">·</span>
              <time
                dateTime={post.createdAt}
                className="text-[13px] font-medium text-[color:var(--ink-3)]"
              >
                {relativeTime(post.createdAt)}
              </time>
            </div>

            {post.caption ? (
              <p className="mt-1 whitespace-pre-wrap text-[15px] font-medium leading-[1.45] text-[color:var(--ink)]">
                {post.caption}
              </p>
            ) : null}
          </button>

          {images.length > 0 ? (
            <button
              type="button"
              onClick={onOpen}
              className="mt-3 block w-full overflow-hidden rounded-2xl border border-[color:var(--line)] bg-[color:var(--canvas)] sy-ring"
            >
              {images.length === 1 ? (
                <img
                  src={images[0]}
                  alt=""
                  className="aspect-[16/10] w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div
                  className={cn(
                    'grid gap-0.5',
                    images.length === 2 ? 'grid-cols-2' : 'grid-cols-2'
                  )}
                >
                  {images.slice(0, 4).map((src, i) => (
                    <img
                      key={`${src}-${i}`}
                      src={src}
                      alt=""
                      className={cn(
                        'w-full object-cover',
                        images.length === 3 && i === 0 ? 'row-span-2 aspect-[3/4]' : 'aspect-square',
                        images.length === 2 && 'aspect-[4/5]'
                      )}
                      loading="lazy"
                    />
                  ))}
                </div>
              )}
            </button>
          ) : null}

          {tags.length > 0 ? (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {tags.slice(0, 4).map((tag) => (
                <span
                  key={tag}
                  className="text-[13px] font-semibold text-[color:var(--blue)]"
                >
                  #{tag.replace(/^#/, '')}
                </span>
              ))}
            </div>
          ) : null}

          <div className="-ml-2 mt-1 flex max-w-md items-center justify-between">
            <ActionBtn
              label="Izohlar"
              count={post.commentsCount}
              hoverBg="group-hover:bg-[color:var(--blue)]/10"
              onClick={(e) => {
                e.stopPropagation()
                onOpen()
              }}
            >
              <MessageText1
                size={18}
                color="currentColor"
                variant="Linear"
                className="group-hover:text-[color:var(--blue)]"
              />
            </ActionBtn>

            <ActionBtn
              label="Qayta ulashish"
              hoverBg="group-hover:bg-emerald-500/10"
              onClick={(e) => {
                e.stopPropagation()
                onRepost()
              }}
            >
              <Repeat
                size={18}
                color="currentColor"
                variant="Linear"
                className="group-hover:text-emerald-600"
              />
            </ActionBtn>

            <ActionBtn
              label={post.likedByMe ? 'Unlike' : 'Like'}
              count={post.likesCount}
              active={post.likedByMe}
              activeColor="text-[#F91880]"
              hoverBg="group-hover:bg-[#F91880]/10"
              onClick={(e) => {
                e.stopPropagation()
                onLike()
              }}
            >
              <Heart
                size={18}
                color={post.likedByMe ? '#F91880' : 'currentColor'}
                variant={post.likedByMe ? 'Bulk' : 'Linear'}
                className="group-hover:text-[#F91880]"
              />
            </ActionBtn>

            <ActionBtn
              label="Ulashish"
              hoverBg="group-hover:bg-[color:var(--blue)]/10"
              onClick={(e) => {
                e.stopPropagation()
                onShare()
              }}
            >
              <ExportSquare
                size={18}
                color="currentColor"
                variant="Linear"
                className="group-hover:text-[color:var(--blue)]"
              />
            </ActionBtn>
          </div>
        </div>
      </div>
    </article>
  )
}

export function FeedPage() {
  const navigate = useNavigate()
  const toast = useToast()
  const [posts, setPosts] = useState<FeedPost[]>([])
  const [nextCursor, setNextCursor] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  const load = useCallback(async (opts?: { soft?: boolean }) => {
    if (opts?.soft) setRefreshing(true)
    else setLoading(true)
    setError(false)
    try {
      const res = await listPosts(undefined, 20)
      setPosts(res.items)
      setNextCursor(res.nextCursor)
    } catch {
      setPosts([])
      setNextCursor(null)
      setError(true)
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const loadMore = async () => {
    if (!nextCursor || loadingMore) return
    setLoadingMore(true)
    try {
      const res = await listPosts(nextCursor, 20)
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p._id))
        return [...prev, ...res.items.filter((p) => !seen.has(p._id))]
      })
      setNextCursor(res.nextCursor)
    } catch {
      /* keep current list */
    } finally {
      setLoadingMore(false)
    }
  }

  const onLike = async (post: FeedPost) => {
    const nextLiked = !post.likedByMe
    setPosts((ps) =>
      ps.map((p) =>
        p._id === post._id
          ? {
              ...p,
              likedByMe: nextLiked,
              likesCount: nextLiked ? p.likesCount + 1 : Math.max(0, p.likesCount - 1),
            }
          : p
      )
    )
    try {
      await togglePostLike(post._id, nextLiked)
    } catch {
      setPosts((ps) =>
        ps.map((p) =>
          p._id === post._id
            ? { ...p, likedByMe: post.likedByMe, likesCount: post.likesCount }
            : p
        )
      )
    }
  }

  const postLink = (post: FeedPost) => ({
    url: `${window.location.origin}/post/${post._id}`,
    text: post.caption || 'ShifoYoʻl yangiligi',
  })

  /** Telegram ichida: chatni tanlab yuborish oynasi. */
  const onRepost = (post: FeedPost) => {
    const { url, text } = postLink(post)
    const share = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text.slice(0, 200))}`
    const tg = window.Telegram?.WebApp
    if (tg?.openTelegramLink) tg.openTelegramLink(share)
    else window.open(share, '_blank', 'noopener')
  }

  const onShare = async (post: FeedPost) => {
    const { url, text } = postLink(post)
    try {
      if (navigator.share) {
        await navigator.share({ title: 'ShifoYoʻl', text, url })
        return
      }
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`)
      toast.show('Havola nusxalandi', 'ok')
    } catch {
      onRepost(post)
    }
  }

  return (
    <div className="-mx-4">
      {/* Sticky X-style header */}
      <header className="sticky top-0 z-20 border-b border-[color:var(--line)] bg-[color:var(--canvas)]/90 px-4 backdrop-blur-xl">
        <div className="flex h-14 items-center justify-between">
          <div className="min-w-0">
            <h1 className="text-[20px] font-semibold tracking-[-0.02em] text-[color:var(--ink)]">
              Yangiliklar
            </h1>
          </div>
          <button
            type="button"
            aria-label="Yangilash"
            disabled={loading || refreshing}
            onClick={() => void load({ soft: true })}
            className="flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] border-[color:var(--ink)] transition active:scale-94 active:bg-[color:var(--blue)] active:border-[color:var(--blue)] sy-ring disabled:opacity-50"
          >
            <Refresh2
              size={18}
              color="var(--ink)"
              variant="Linear"
              className={cn(refreshing && 'animate-spin')}
            />
          </button>
        </div>
        {/* For you tab strip — Twitter-like */}
        <div className="flex">
          <div className="relative flex-1 pb-3 text-center">
            <span className="text-[15px] font-semibold text-[color:var(--ink)]">Siz uchun</span>
            <span className="absolute bottom-0 left-1/2 h-1 w-14 -translate-x-1/2 rounded-full bg-[color:var(--blue)]" />
          </div>
          <div className="flex-1 pb-3 text-center">
            <span className="text-[15px] font-medium text-[color:var(--ink-3)]">Klinika</span>
          </div>
        </div>
      </header>

      {loading ? (
        <FeedSkeleton />
      ) : error ? (
        <div className="px-4 py-8">
          <ErrorState onRetry={() => void load()} />
        </div>
      ) : posts.length === 0 ? (
        <div className="px-4 py-8">
          <EmptyState
            title="Lenta boʻsh"
            caption="Tez orada klinikalar yangiliklari shu yerda chiqadi."
          />
        </div>
      ) : (
        <>
          <div>
            {posts.map((p) => (
              <PostRow
                key={p._id}
                post={p}
                onOpen={() => navigate(`/post/${p._id}`)}
                onLike={() => void onLike(p)}
                onRepost={() => onRepost(p)}
                onShare={() => void onShare(p)}
              />
            ))}
          </div>

          {nextCursor ? (
            <div className="flex justify-center border-b border-[color:var(--line)] px-4 py-4">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void loadMore()}
                className="h-11 rounded-full border-[1.5px] border-[color:var(--line)] bg-[color:var(--card)] px-5 text-[14px] font-semibold text-[color:var(--blue)] transition active:scale-95 sy-ring disabled:opacity-50"
              >
                {loadingMore ? 'Yuklanmoqda…' : 'Yana yuklash'}
              </button>
            </div>
          ) : (
            <p className="px-4 py-6 text-center text-[13px] font-medium text-[color:var(--ink-3)]">
              Oxirigacha koʻrdingiz
            </p>
          )}
        </>
      )}
    </div>
  )
}
