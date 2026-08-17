import { useEffect, useState } from 'react'
import { ZoomableImages } from '@/components/image-lightbox'
import { useParams } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { fetchPostBySlug, type Post } from '@/features/content/api'
import { usePageMeta } from '@/hooks/use-page-meta'
import { useSettings } from '@/store/settings'
import { NotFoundPage } from '@/site/not-found-page'
import { PostCommentsSection } from '@/features/feedback/post-comments-section'

/**
 * Trang phụ tự tạo ở Admin → Trang, hiển thị tại /<đường-dẫn>.
 * Route này đặt CUỐI danh sách nên không chiếm chỗ của các trang cố định.
 */
export function CustomPage() {
  const { slug = '' } = useParams()
  const s = useSettings((x) => x.settings)
  const [page, setPage] = useState<Post | null | 'loading'>('loading')

  usePageMeta({
    title: page && page !== 'loading' ? (page.seoTitle || `${page.title} - ${s.companyName}`) : undefined,
    description: page && page !== 'loading' ? (page.seoDescription || page.excerpt) : undefined,
    image: page && page !== 'loading' ? page.coverUrl : undefined,
  })

  useEffect(() => {
    setPage('loading')
    window.scrollTo({ top: 0 })
    fetchPostBySlug('page', slug).then(setPage).catch(() => setPage(null))
  }, [slug])

  if (page === 'loading') {
    return <div className="text-muted-foreground container grid place-items-center py-32"><Loader2 className="size-6 animate-spin" /></div>
  }
  // Trang nháp bị RLS chặn → cũng rơi vào nhánh này.
  if (!page || !page.published) return <NotFoundPage />

  return (
    <article className="container py-10 md:py-14">
      <header className="mx-auto max-w-3xl">
        <h1 className="text-3xl font-extrabold leading-tight md:text-4xl">{page.title}</h1>
        {page.excerpt && <p className="text-muted-foreground mt-4 text-lg leading-relaxed">{page.excerpt}</p>}
      </header>

      {page.coverUrl && (
        <div className="bg-muted mx-auto mt-7 max-w-4xl overflow-hidden rounded-2xl">
          <img src={page.coverUrl} alt={page.title} className="w-full object-cover" />
        </div>
      )}

      <ZoomableImages>
        <div className="prose-bac mx-auto mt-8 max-w-3xl" dangerouslySetInnerHTML={{ __html: page.content }} />
      </ZoomableImages>

      <PostCommentsSection postId={page.id} />
    </article>
  )
}
