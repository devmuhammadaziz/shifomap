import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Heart, MessageText1 } from 'iconsax-react'
import { Card, EmptyState, ErrorState, PageSkeleton } from '@/components/ui'
import { api } from '@/lib/api'
import { useAuthStore } from '@/store/auth-store'
import { t } from '@/lib/i18n'

type Post = {
  id: string
  caption: string
  imageUrl: string
  likes: number
  comments: number
  clinicName: string
}

const MOCK_POSTS: Post[] = [
  {
    id: 'p1',
    caption: 'Yurak salomatligi bo‘yicha bepul skrinings kunlari — 10–12 dekabr.',
    imageUrl: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=800&q=80',
    likes: 128,
    comments: 14,
    clinicName: 'Akfa Medline',
  },
  {
    id: 'p2',
    caption: 'Bolalar uchun pediatr qabuli endi online bron qilinadi.',
    imageUrl: 'https://images.unsplash.com/photo-1631217868264-e5b90bb7e133?w=800&q=80',
    likes: 86,
    comments: 9,
    clinicName: "Shifo Yo'li Markazi",
  },
  {
    id: 'p3',
    caption: 'Stomatologiya: ultratovushli tozalash aksiyasi — 320 000 UZS.',
    imageUrl: 'https://images.unsplash.com/photo-1606811841689-23dfddce3e95?w=800&q=80',
    likes: 54,
    comments: 6,
    clinicName: 'Samarkand Premium',
  },
]

export function FeedPage() {
  const lang = useAuthStore((s) => s.language) || 'uz'
  const navigate = useNavigate()
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)

  useEffect(() => {
    api
      .get('/posts')
      .then((r) => {
        const d = r.data?.data ?? r.data
        const list = Array.isArray(d) ? d : d?.posts || d?.items || []
        const mapped = (list as Record<string, unknown>[]).map((p) => ({
          id: String(p._id || p.id || ''),
          caption: String(p.caption || p.text || 'Post'),
          imageUrl: String(p.mediaUrl || p.imageUrl || ''),
          likes: Number(p.likesCount || 0),
          comments: Number(p.commentsCount || 0),
          clinicName: String(p.clinicDisplayName || p.authorName || ''),
        }))
        setPosts(mapped.filter((p) => p.id).length ? mapped.filter((p) => p.id) : MOCK_POSTS)
      })
      .catch(() => {
        setPosts(MOCK_POSTS)
        setError(true)
      })
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-5">
      <div>
        <p className="text-overline">Yangiliklar</p>
        <h1 className="mt-1 text-h1 text-text-1">{t(lang, 'feed')}</h1>
      </div>

      {loading ? (
        <PageSkeleton />
      ) : error && posts.length === 0 ? (
        <ErrorState onRetry={() => window.location.reload()} />
      ) : posts.length === 0 ? (
        <EmptyState title="Lenta bo‘sh" caption="Tez orada klinikalar yangiliklari chiqadi." />
      ) : (
        <div className="space-y-4">
          {posts.map((p) => (
            <Card key={p.id} pressable className="overflow-hidden p-0">
              <button
                type="button"
                className="block w-full text-left sy-ring"
                onClick={() => navigate(`/post/${p.id}`)}
              >
                {p.imageUrl ? (
                  <div className="aspect-[16/10] w-full bg-surface-muted">
                    <img
                      src={p.imageUrl}
                      alt=""
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  </div>
                ) : null}
                <div className="p-4">
                  {p.clinicName ? (
                    <p className="text-[12px] font-bold uppercase tracking-wide text-brand-700">
                      {p.clinicName}
                    </p>
                  ) : null}
                  <p className="mt-2 text-[15px] font-semibold leading-relaxed text-text-1">
                    {p.caption}
                  </p>
                  <div className="mt-3 flex items-center gap-4 text-[13px] font-semibold text-text-3">
                    <span className="inline-flex items-center gap-1.5">
                      <Heart size={16} color="var(--err)" variant="Bulk" />
                      {p.likes}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <MessageText1 size={16} color="var(--text-3)" variant="Linear" />
                      {p.comments}
                    </span>
                  </div>
                </div>
              </button>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
