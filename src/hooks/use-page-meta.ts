import { useEffect } from 'react'

function upsert(selector: string, attr: 'name' | 'property', key: string, content?: string) {
  if (!content) return
  let el = document.head.querySelector<HTMLMetaElement>(selector)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

/** Đặt <link rel="canonical"> - gộp các URL trùng (vd. /search?brand=Kia) về một URL chuẩn. */
function upsertCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!el) {
    el = document.createElement('link')
    el.setAttribute('rel', 'canonical')
    document.head.appendChild(el)
  }
  el.setAttribute('href', href)
}

interface PageMeta {
  title?: string
  description?: string
  image?: string
  url?: string
}

/** Đặt <title> + thẻ meta/OG động cho từng trang (tab trình duyệt + chia sẻ link). */
export function usePageMeta({ title, description, image, url }: PageMeta) {
  useEffect(() => {
    const prevTitle = document.title
    if (title) document.title = title
    // Canonical/OG bỏ query & hash để gộp các biến thể URL về một trang chuẩn.
    const canonical = url ?? `${window.location.origin}${window.location.pathname}`
    upsert('meta[name="description"]', 'name', 'description', description)
    upsert('meta[property="og:title"]', 'property', 'og:title', title)
    upsert('meta[property="og:description"]', 'property', 'og:description', description)
    upsert('meta[property="og:image"]', 'property', 'og:image', image)
    upsert('meta[property="og:url"]', 'property', 'og:url', canonical)
    upsert('meta[property="og:type"]', 'property', 'og:type', 'website')
    upsert('meta[name="twitter:card"]', 'name', 'twitter:card', image ? 'summary_large_image' : 'summary')
    upsertCanonical(canonical)
    return () => { document.title = prevTitle }
  }, [title, description, image, url])
}

/** Chặn công cụ tìm kiếm index trang (dùng cho khu vực admin/riêng tư). */
export function useNoIndex() {
  useEffect(() => {
    const el = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]')
    const prev = el?.getAttribute('content') ?? 'index, follow'
    if (el) el.setAttribute('content', 'noindex, nofollow')
    return () => { if (el) el.setAttribute('content', prev) }
  }, [])
}

/** Chèn dữ liệu có cấu trúc JSON-LD (schema.org) cho trang - giúp Google hiểu nội dung. */
export function useJsonLd(data: Record<string, unknown> | null) {
  const json = data ? JSON.stringify(data) : ''
  useEffect(() => {
    if (!json) return
    /* Máy chủ (middleware.ts) đã chèn sẵn một khối JSON-LD cho bot đọc khi chưa
       chạy JavaScript. Trang chạy rồi thì bỏ khối đó đi, dùng bản đầy đủ hơn ở
       đây - để hai khối cùng loại nằm chung một trang là dữ liệu bị nhân đôi. */
    document.head.querySelectorAll('script[type="application/ld+json"][data-ssr]').forEach((n) => n.remove())
    const el = document.createElement('script')
    el.type = 'application/ld+json'
    el.textContent = json
    document.head.appendChild(el)
    return () => { el.remove() }
  }, [json])
}
