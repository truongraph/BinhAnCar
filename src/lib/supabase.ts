import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
// Chấp nhận cả key kiểu mới (publishable) lẫn anon key cũ.
const anon = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  || import.meta.env.VITE_SUPABASE_ANON_KEY) as string | undefined

export const STORAGE_BUCKET =
  (import.meta.env.VITE_STORAGE_BUCKET as string | undefined) || 'car-images'

/** true khi đã cấu hình Supabase (.env). Nếu chưa, app hiện hướng dẫn. */
export const isBackend = Boolean(url && anon)

export const supabase: SupabaseClient | null = isBackend
  ? createClient(url!, anon!, {
      auth: { persistSession: true, autoRefreshToken: true },
    })
  : null

/**
 * Client RIÊNG cho khu vực /admin - dùng storageKey khác nên phiên đăng nhập
 * quản trị KHÔNG đụng phiên khách trên website (đăng nhập 2 tài khoản song song
 * trên cùng trình duyệt mà không bị đá nhau).
 */
export const supabaseAdmin: SupabaseClient | null = isBackend
  ? createClient(url!, anon!, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'sb-bac-admin-auth' },
    })
  : null
