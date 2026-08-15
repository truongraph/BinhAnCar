import { supabase, supabaseAdmin } from '@/lib/supabase'

/* ==================== KIỂU DỮ LIỆU ==================== */

export type FeedbackStatus = 'pending' | 'approved' | 'rejected'

export interface CarReview {
  id: string
  carId: string
  name: string
  phone: string
  rating: number
  content: string
  status: FeedbackStatus
  adminReply: string
  repliedAt: string | null
  createdAt: string
  /** Tên xe — chỉ có ở danh sách phía quản trị (join sang bảng cars). */
  car?: { name: string; brand?: string; model?: string; plate?: string } | null
}

export interface PostComment {
  id: string
  postId: string
  parentId: string | null
  name: string
  email: string
  content: string
  status: FeedbackStatus
  isAdmin: boolean
  createdAt: string
  /** Tiêu đề bài — chỉ có ở danh sách phía quản trị. */
  post?: { title: string; slug: string; type: string } | null
}

const db = () => {
  if (!supabase) throw new Error('Chưa cấu hình Supabase.')
  return supabase
}
const adb = () => {
  if (!supabaseAdmin) throw new Error('Chưa cấu hình Supabase.')
  return supabaseAdmin
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const mapReview = (r: any): CarReview => ({
  id: r.id,
  carId: r.car_id,
  name: r.name ?? '',
  phone: r.phone ?? '',
  rating: Number(r.rating) || 0,
  content: r.content ?? '',
  status: r.status ?? 'pending',
  adminReply: r.admin_reply ?? '',
  repliedAt: r.replied_at ?? null,
  createdAt: r.created_at,
  car: r.car
    ? {
        name: r.car.name ?? '',
        brand: r.car.brand?.name,
        model: r.car.model?.name,
        plate: r.car.license_plate ?? '',
      }
    : null,
})

const mapComment = (r: any): PostComment => ({
  id: r.id,
  postId: r.post_id,
  parentId: r.parent_id ?? null,
  name: r.name ?? '',
  email: r.email ?? '',
  content: r.content ?? '',
  status: r.status ?? 'pending',
  isAdmin: !!r.is_admin,
  createdAt: r.created_at,
  post: r.post ? { title: r.post.title ?? '', slug: r.post.slug ?? '', type: r.post.type ?? '' } : null,
})

/* ==================== ĐÁNH GIÁ XE ==================== */

/** Đánh giá ĐÃ DUYỆT của một xe — dùng cho website. */
export async function fetchCarReviews(carId: string): Promise<CarReview[]> {
  const { data, error } = await db()
    .from('car_reviews').select('*')
    .eq('car_id', carId).eq('status', 'approved')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map(mapReview)
}

/** Khách gửi đánh giá — luôn vào hàng chờ duyệt. */
export async function submitCarReview(input: {
  carId: string; name: string; phone: string; rating: number; content: string
}): Promise<void> {
  const { error } = await db().from('car_reviews').insert({
    car_id: input.carId,
    name: input.name.trim(),
    phone: input.phone.trim(),
    rating: input.rating,
    content: input.content.trim(),
    status: 'pending',
  })
  if (error) throw error
}

/** Toàn bộ đánh giá cho trang quản trị, kèm tên xe. */
export async function fetchAllReviews(): Promise<CarReview[]> {
  const { data, error } = await adb()
    .from('car_reviews')
    .select('*, car:cars(name, license_plate, brand:brands(name), model:car_models(name))')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map(mapReview)
}

export async function setReviewStatus(id: string, status: FeedbackStatus): Promise<void> {
  const { error } = await adb().from('car_reviews').update({ status }).eq('id', id)
  if (error) throw error
}

export async function replyReview(id: string, reply: string): Promise<void> {
  const { error } = await adb().from('car_reviews')
    .update({ admin_reply: reply.trim(), replied_at: reply.trim() ? new Date().toISOString() : null })
    .eq('id', id)
  if (error) throw error
}

export async function deleteReview(id: string): Promise<void> {
  const { error } = await adb().from('car_reviews').delete().eq('id', id)
  if (error) throw error
}

/* ==================== BÌNH LUẬN BÀI VIẾT ==================== */

/** Bình luận ĐÃ DUYỆT của một bài — dùng cho website. */
export async function fetchPostComments(postId: string): Promise<PostComment[]> {
  const { data, error } = await db()
    .from('post_comments').select('*')
    .eq('post_id', postId).eq('status', 'approved')
    .order('created_at', { ascending: true })
  if (error) throw error
  return (data ?? []).map(mapComment)
}

export async function submitPostComment(input: {
  postId: string; parentId?: string | null; name: string; email: string; content: string
}): Promise<void> {
  const { error } = await db().from('post_comments').insert({
    post_id: input.postId,
    parent_id: input.parentId ?? null,
    name: input.name.trim(),
    email: input.email.trim(),
    content: input.content.trim(),
    status: 'pending',
    is_admin: false,
  })
  if (error) throw error
}

/** Toàn bộ bình luận cho trang quản trị, kèm tiêu đề bài. */
export async function fetchAllComments(): Promise<PostComment[]> {
  const { data, error } = await adb()
    .from('post_comments')
    .select('*, post:posts(title, slug, type)')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []).map(mapComment)
}

export async function setCommentStatus(id: string, status: FeedbackStatus): Promise<void> {
  const { error } = await adb().from('post_comments').update({ status }).eq('id', id)
  if (error) throw error
}

export async function deleteComment(id: string): Promise<void> {
  const { error } = await adb().from('post_comments').delete().eq('id', id)
  if (error) throw error
}

/** Quản trị trả lời một bình luận — trả lời được duyệt sẵn. */
export async function replyComment(input: {
  postId: string; parentId: string; name: string; content: string
}): Promise<void> {
  const { error } = await adb().from('post_comments').insert({
    post_id: input.postId,
    parent_id: input.parentId,
    name: input.name,
    email: '',
    content: input.content.trim(),
    status: 'approved',
    is_admin: true,
  })
  if (error) throw error
}

/** Số mục đang chờ duyệt — hiện huy hiệu ở sidebar và trang tổng quan. */
export async function fetchPendingCounts(): Promise<{ reviews: number; comments: number }> {
  const client = adb()
  const [r, c] = await Promise.all([
    client.from('car_reviews').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
    client.from('post_comments').select('id', { count: 'exact', head: true }).eq('status', 'pending'),
  ])
  return { reviews: r.count ?? 0, comments: c.count ?? 0 }
}
