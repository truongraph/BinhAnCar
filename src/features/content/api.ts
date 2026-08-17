import { supabase, supabaseAdmin, STORAGE_BUCKET } from '@/lib/supabase'
import { compressImage } from '@/lib/image'
import { deleteR2File, listR2Files, r2Enabled, uploadToR2 } from '@/lib/r2'
import type { Block } from './blocks'

/* ==================== KIỂU DỮ LIỆU ==================== */

export type PostType = 'service' | 'news' | 'page'

export interface Post {
  id: string
  type: PostType
  title: string
  slug: string
  excerpt: string
  coverUrl: string
  /** Thân bài dạng HTML - bài cũ, đồng thời là bản chụp của khối để SEO. */
  content: string
  /** Thân bài dạng KHỐI. Có khối thì website hiển thị theo khối. */
  blocks: Block[]
  /** SEO riêng của bài — bỏ trống thì web tự dùng tiêu đề + mô tả ngắn. */
  seoTitle: string
  seoDescription: string
  published: boolean
  publishedAt: string | null
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface GalleryImage {
  id: string
  url: string
  caption: string
  takenAt: string | null
  sortOrder: number
  createdAt: string
}

export interface PostInput {
  type: PostType
  title: string
  slug: string
  excerpt: string
  coverUrl: string
  content: string
  blocks?: Block[]
  seoTitle?: string
  seoDescription?: string
  published: boolean
  sortOrder?: number
}

const db = () => {
  if (!supabase) throw new Error('Chưa cấu hình Supabase.')
  return supabase
}
const adb = () => {
  if (!supabaseAdmin) throw new Error('Chưa cấu hình Supabase.')
  return supabaseAdmin
}

const mapPost = (r: Record<string, unknown>): Post => ({
  id: r.id as string,
  type: r.type as PostType,
  title: (r.title as string) ?? '',
  slug: (r.slug as string) ?? '',
  excerpt: (r.excerpt as string) ?? '',
  coverUrl: (r.cover_url as string) ?? '',
  content: (r.content as string) ?? '',
  blocks: Array.isArray(r.blocks) ? (r.blocks as Block[]) : [],
  seoTitle: (r.seo_title as string) ?? '',
  seoDescription: (r.seo_description as string) ?? '',
  published: Boolean(r.published),
  publishedAt: (r.published_at as string) ?? null,
  sortOrder: (r.sort_order as number) ?? 0,
  createdAt: r.created_at as string,
  updatedAt: r.updated_at as string,
})

const mapImage = (r: Record<string, unknown>): GalleryImage => ({
  id: r.id as string,
  url: (r.url as string) ?? '',
  caption: (r.caption as string) ?? '',
  takenAt: (r.taken_at as string) ?? null,
  sortOrder: (r.sort_order as number) ?? 0,
  createdAt: r.created_at as string,
})

/** Bỏ dấu tiếng Việt và biến tiêu đề thành slug URL. */
export function slugify(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
}

/* ==================== BÀI VIẾT ==================== */

/** Danh sách bài cho ADMIN - gồm cả bản nháp. */
export async function fetchPostsAdmin(type: PostType): Promise<Post[]> {
  const { data, error } = await adb()
    .from('posts').select('*').eq('type', type)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map(mapPost)
}

/* Các cột đủ để dựng THẺ bài viết (ảnh bìa, tiêu đề, mô tả ngắn, ngày đăng).
   Cố ý BỎ `content` và `blocks`: đó là toàn bộ thân bài dạng HTML/khối - đo được
   52KB cho mục Tin tức, tải về chỉ để hiện 4 cái thẻ ở trang chủ rồi vứt đi.
   Bản gọn còn 4KB. Trang chi tiết bài vẫn lấy đủ qua fetchPostBySlug. */
const POST_CARD_SELECT =
  'id,type,title,slug,excerpt,cover_url,published,published_at,sort_order,created_at,updated_at'

/**
 * 3 dịch vụ mà MÁY CHỦ đã nhúng sẵn vào HTML trang chủ (thẻ #__boot_services,
 * xem middleware.ts). Dải ảnh dịch vụ nằm ngay trong màn hình đầu; không có
 * bản nhúng này thì phải chờ mã JS chạy xong rồi mới hỏi được máy chủ, đo trên
 * 4G là 6 giây mới thấy ảnh. Trả về null nếu không có (trang khác, hoặc chạy
 * bằng máy chủ phát triển) - lúc đó vẫn gọi mạng như thường.
 */
export function bootServices(): Post[] | null {
  if (typeof document === 'undefined') return null
  const el = document.getElementById('__boot_services')
  if (!el?.textContent) return null
  try {
    const rows = JSON.parse(el.textContent) as Record<string, unknown>[]
    return Array.isArray(rows) && rows.length ? rows.map(mapPost) : null
  } catch {
    return null
  }
}

/** Danh sách bài ĐÃ ĐĂNG cho website (chỉ dữ liệu để hiện thẻ, không có thân bài). */
export async function fetchPublishedPosts(type: PostType): Promise<Post[]> {
  const { data, error } = await db()
    .from('posts').select(POST_CARD_SELECT).eq('type', type).eq('published', true)
    .order('sort_order', { ascending: true })
    .order('published_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map(mapPost)
}

export async function fetchPostBySlug(type: PostType, slug: string): Promise<Post | null> {
  const { data, error } = await db()
    .from('posts').select('*').eq('type', type).eq('slug', slug).maybeSingle()
  if (error) throw error
  return data ? mapPost(data) : null
}

export async function fetchPost(id: string): Promise<Post | null> {
  const { data, error } = await adb().from('posts').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data ? mapPost(data) : null
}

export async function savePost(input: PostInput & { id?: string }): Promise<Post> {
  const body = {
    type: input.type,
    title: input.title,
    slug: input.slug,
    excerpt: input.excerpt,
    cover_url: input.coverUrl,
    content: input.content,
    // Chỉ gửi `blocks` khi thật sự có - website đang soạn bài dạng HTML nên
    // bỏ qua cột này, tránh lỗi ở cơ sở dữ liệu chưa chạy migrate-post-blocks.sql.
    ...(input.blocks?.length ? { blocks: input.blocks } : {}),
    seo_title: input.seoTitle ?? '',
    seo_description: input.seoDescription ?? '',
    published: input.published,
    // Ghi mốc đăng lần đầu; bỏ nháp lại thì giữ nguyên mốc cũ.
    published_at: input.published ? new Date().toISOString() : null,
    sort_order: input.sortOrder ?? 0,
  }
  const q = input.id
    ? adb().from('posts').update(body).eq('id', input.id).select().single()
    : adb().from('posts').insert(body).select().single()
  const { data, error } = await q
  if (error) throw error
  return mapPost(data)
}

export async function deletePost(id: string): Promise<void> {
  const { error } = await adb().from('posts').delete().eq('id', id)
  if (error) throw error
}

export async function setPostPublished(id: string, published: boolean): Promise<void> {
  const { error } = await adb().from('posts')
    .update({ published, published_at: published ? new Date().toISOString() : null })
    .eq('id', id)
  if (error) throw error
}

/* ==================== THƯ VIỆN ẢNH ==================== */

export async function fetchGallery(): Promise<GalleryImage[]> {
  const { data, error } = await db()
    .from('gallery_images').select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map(mapImage)
}

export async function addGalleryImages(
  items: { url: string; caption?: string; takenAt?: string | null }[],
): Promise<void> {
  if (!items.length) return
  const { error } = await adb().from('gallery_images').insert(
    items.map((i, n) => ({
      url: i.url,
      caption: i.caption ?? '',
      taken_at: i.takenAt || null,
      sort_order: n,
    })),
  )
  if (error) throw error
}

export async function updateGalleryImage(
  id: string,
  patch: { caption?: string; takenAt?: string | null; sortOrder?: number },
): Promise<void> {
  const body: Record<string, unknown> = {}
  if (patch.caption !== undefined) body.caption = patch.caption
  if (patch.takenAt !== undefined) body.taken_at = patch.takenAt || null
  if (patch.sortOrder !== undefined) body.sort_order = patch.sortOrder
  const { error } = await adb().from('gallery_images').update(body).eq('id', id)
  if (error) throw error
}

export async function deleteGalleryImage(id: string): Promise<void> {
  const { error } = await adb().from('gallery_images').delete().eq('id', id)
  if (error) throw error
}

/* ==================== UPLOAD ẢNH ==================== */

/** Thư mục con trong bucket `media`. */
export type MediaFolder = 'posts' | 'gallery' | 'brands'

/** Đẩy ảnh lên bucket `media`, trả về URL công khai. */
export async function uploadMedia(file: File, folder: MediaFolder = 'posts'): Promise<string> {
  const client = adb()
  const optimized = await compressImage(file, { maxDim: 1800, quality: 0.85 })
  if (r2Enabled) return uploadToR2(optimized, folder)
  const ext = optimized.name.split('.').pop() || 'jpg'
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(8)))
    .map((b) => b.toString(16).padStart(2, '0')).join('')
  const path = `${folder}/${rand}.${ext}`
  const { error } = await client.storage.from('media').upload(path, optimized, {
    cacheControl: '3600', upsert: false, contentType: optimized.type,
  })
  if (error) throw error
  return client.storage.from('media').getPublicUrl(path).data.publicUrl
}

/* ==================== THƯ VIỆN MEDIA (kho file trên Storage) ==================== */

export interface MediaFile {
  /** Đường dẫn trong bucket, VD: "posts/ab12.webp" - dùng làm khoá và để xoá. */
  path: string
  bucket: string
  name: string
  url: string
  size: number
  createdAt: string
}

/** Các thư mục được liệt kê trong bucket `media`. */
const MEDIA_FOLDERS: MediaFolder[] = ['posts', 'gallery', 'brands']

/**
 * Liệt kê MỌI ảnh đã tải lên - gồm ảnh bài viết/thư viện (bucket `media`)
 * và ảnh xe (bucket `car-images`). Đọc trực tiếp từ Storage nên không cần
 * bảng phụ; xoá ở đây là xoá file thật.
 */
export async function fetchMediaFiles(): Promise<MediaFile[]> {
  const client = adb()
  const out: MediaFile[] = []

  const listFolder = async (bucket: string, folder: string) => {
    const { data, error } = await client.storage.from(bucket).list(folder, {
      limit: 1000,
      sortBy: { column: 'created_at', order: 'desc' },
    })
    if (error || !data) return
    for (const f of data) {
      // Storage trả cả "thư mục ảo" (không có metadata) - bỏ qua.
      if (!f.id && !f.metadata) continue
      const path = folder ? `${folder}/${f.name}` : f.name
      out.push({
        path,
        bucket,
        name: f.name,
        url: client.storage.from(bucket).getPublicUrl(path).data.publicUrl,
        size: (f.metadata as { size?: number } | null)?.size ?? 0,
        createdAt: f.created_at ?? '',
      })
    }
  }

  for (const folder of MEDIA_FOLDERS) await listFolder('media', folder)
  await listFolder(STORAGE_BUCKET, 'cars')

  /* Ảnh trên R2 (nếu đã bật). Gộp chung một danh sách với ảnh còn ở Supabase để
     admin chỉ nhìn một chỗ - `bucket: 'r2'` là dấu để lúc xoá biết gọi bên nào. */
  if (r2Enabled) {
    try {
      for (const f of await listR2Files()) {
        out.push({
          path: f.key,
          bucket: 'r2',
          name: f.key.split('/').pop() ?? f.key,
          url: f.url,
          size: f.size,
          createdAt: f.modified,
        })
      }
    } catch { /* R2 lỗi thì vẫn hiện được ảnh cũ, không chặn cả màn hình */ }
  }

  return out.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
}

export async function deleteMediaFile(bucket: string, path: string): Promise<void> {
  if (bucket === 'r2') { await deleteR2File(path); return }
  const { error } = await adb().storage.from(bucket).remove([path])
  if (error) throw error
}

/** Tải nhiều ảnh lên thư viện Media (không gắn vào bài nào). */
export async function uploadMediaFiles(files: File[]): Promise<string[]> {
  const urls: string[] = []
  for (const f of files) urls.push(await uploadMedia(f, 'posts'))
  return urls
}
