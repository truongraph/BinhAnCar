import { create } from 'zustand'
import { supabaseAdmin, isBackend } from '@/lib/supabase'

interface AuthResult { ok: boolean; msg: string }

interface AuthState {
  loggedIn: boolean
  isAdmin: boolean
  email: string
  ready: boolean
  initAuth: () => Promise<void>
  login: (email: string, password: string) => Promise<AuthResult>
  logout: () => Promise<void>
  changePassword: (newPass: string) => Promise<AuthResult>
}

/** Kiểm tra người dùng hiện tại có phải quản trị (profiles.is_admin) không. */
async function checkAdmin(userId: string): Promise<boolean> {
  if (!supabaseAdmin) return false
  const { data, error } = await supabaseAdmin.from('profiles').select('is_admin').eq('id', userId).maybeSingle()
  // Bảng profiles chưa tạo (chưa chạy migrate-profiles.sql) → giữ hành vi cũ: đã đăng nhập = admin.
  if (error) return true
  return !!data?.is_admin
}

export const useAuth = create<AuthState>((set, get) => ({
  loggedIn: false,
  isAdmin: false,
  email: '',
  ready: !isBackend, // nếu chưa cấu hình backend thì coi như sẵn sàng (hiện hướng dẫn)
  initAuth: async () => {
    if (!isBackend || !supabaseAdmin) { set({ ready: true }); return }
    const { data } = await supabaseAdmin.auth.getSession()
    const session = data.session
    const isAdmin = session ? await checkAdmin(session.user.id) : false
    set({ loggedIn: !!session, isAdmin, email: session?.user.email ?? '', ready: true })
    supabaseAdmin.auth.onAuthStateChange(async (_e, session) => {
      const isAdmin = session ? await checkAdmin(session.user.id) : false
      set({ loggedIn: !!session, isAdmin, email: session?.user.email ?? get().email })
    })
  },
  login: async (email, password) => {
    if (!isBackend || !supabaseAdmin) return { ok: false, msg: 'Chưa cấu hình Supabase (.env).' }
    const { data, error } = await supabaseAdmin.auth.signInWithPassword({ email: email.trim(), password })
    if (error) return { ok: false, msg: 'Email hoặc mật khẩu không đúng.' }
    const isAdmin = await checkAdmin(data.user.id)
    if (!isAdmin) {
      await supabaseAdmin.auth.signOut()
      return { ok: false, msg: 'Tài khoản này không có quyền quản trị.' }
    }
    set({ loggedIn: true, isAdmin: true, email: email.trim() })
    return { ok: true, msg: '' }
  },
  logout: async () => {
    if (supabaseAdmin) await supabaseAdmin.auth.signOut()
    set({ loggedIn: false, isAdmin: false })
  },
  changePassword: async (newPass) => {
    if (!supabaseAdmin) return { ok: false, msg: 'Chưa cấu hình Supabase.' }
    if (newPass.length < 6) return { ok: false, msg: 'Mật khẩu mới cần tối thiểu 6 ký tự.' }
    const { error } = await supabaseAdmin.auth.updateUser({ password: newPass })
    if (error) return { ok: false, msg: error.message }
    return { ok: true, msg: 'Đã đổi mật khẩu.' }
  },
}))
