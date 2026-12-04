import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { PageHeader, Card, Loading } from '@/components/ui'
import { api } from '@/lib/api'

export function PostDetailPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const [post, setPost] = useState<any>(null)
  useEffect(() => {
    api
      .get(`/posts/${id}`)
      .then((r) => setPost(r.data?.data ?? r.data))
      .catch(() => setPost(null))
  }, [id])
  if (!post) {
    return (
      <div className="sy-screen">
        <PageHeader title="Post" onBack={() => navigate(-1)} />
        <Loading />
      </div>
    )
  }
  return (
    <div className="sy-screen sy-reveal">
      <PageHeader title="Post" onBack={() => navigate(-1)} />
      <Card>
        <p>{post.caption || post.text}</p>
        <p className="sy-muted" style={{ marginTop: 8 }}>
          ♥ {post.likesCount || 0}
        </p>
      </Card>
    </div>
  )
}
