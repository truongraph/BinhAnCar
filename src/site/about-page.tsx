import { usePageMeta } from '@/hooks/use-page-meta'
import { useSettings } from '@/store/settings'
import { Breadcrumb, PageBg, PageTitle } from '@/site/parts'
import { ZoomableImages } from '@/components/image-lightbox'
import { CarStoreBox, LatestPostsBox, StickyAside } from '@/site/posts-page'

/* Trang GIỚI THIỆU - toàn bộ phần nội dung soạn ở Admin → Trang giới thiệu.
   CỐ Ý KHÔNG còn khối viết cứng trong mã: muốn thêm gì thì viết thẳng trong
   trình soạn thảo, tránh cảnh trang hiện một đằng mà admin sửa được một nẻo. */

export function AboutPage() {
  const s = useSettings((x) => x.settings)
  const cfg = s.aboutPage

  usePageMeta({
    title: cfg.seoTitle || `Giới thiệu - ${s.companyName}`,
    description: cfg.seoDescription
      || `${s.companyName}: ${s.tagline}. Giới thiệu về công ty, cam kết dịch vụ và cách chúng tôi làm việc với khách thuê xe.`,
  })

  return (
    <PageBg>
      <Breadcrumb items={[{ label: 'Giới thiệu' }]} />

      {/* Cùng bố cục với trang tin tức/dịch vụ: nội dung trái - cột gợi ý phải */}
      <div className="container py-4 md:py-8">
        <PageTitle title={`Giới thiệu ${s.companyName}`} lead={s.tagline} />

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-8">
          <div className="min-w-0">
            <div className="border-border bg-card shadow-card rounded-2xl border p-4 sm:p-8">
              {cfg.content ? (
                <ZoomableImages>
                  <div className="prose-bac" dangerouslySetInnerHTML={{ __html: cfg.content }} />
                </ZoomableImages>
              ) : (
                <p className="text-muted-foreground text-[15px] leading-relaxed">
                  Nội dung giới thiệu đang được cập nhật.
                </p>
              )}
            </div>
          </div>

          <StickyAside>
            <LatestPostsBox type="service" limit={3} title="Dịch vụ" />
            <LatestPostsBox type="news" limit={3} title="Bài viết mới nhất" />
            <CarStoreBox limit={5} />
          </StickyAside>
        </div>
      </div>
    </PageBg>
  )
}
