import { create } from 'zustand'
import { supabase, isBackend } from '@/lib/supabase'
import type { AddressValue } from '@/components/address-picker'

interface Result { ok: boolean; msg: string; needConfirm?: boolean }

const EMPTY_ADDRESS: AddressValue = {
  provinceCode: '', provinceName: '', wardCode: '', wardName: '', detail: '',
}

export interface CustomerProfile {
  fullName: string
  phone: string
  email: string
  avatarUrl: string
  address: AddressValue
}

interface CustomerState {
  ready: boolean
  userId: string | null
  email: string
  profile: CustomerProfile | null
  init: () => Promise<void>
  register: (p: { fullName: string; phone: string; email: string; password: string }) => Promise<Result>
  login: (email: string, password: string) => Promise<Result>
  logout: () => Promise<void>
  saveProfile: (patch: Partial<CustomerProfile>) => Promise<Result>
  changePassword: (currentPass: string, newPass: string) => Promise<Result>
  requestDelete: () => Promise<Result>
  sendReset: (email: string) => Promise<Result>
}

type ProfileRow = {
  found: boolean
  error: boolean
  is_admin: boolean
  locked: boolean
  data: any
}

/** Đọc 1 dòng hồ sơ (phân biệt: lỗi bảng / không có dòng / bị khoá / admin). */
async function getProfileRow(userId: string): Promise<ProfileRow> {
  if (!supabase) return { found: false, error: true, is_admin: false, locked: false, data: null }
  const { data, error } = await supabase
    .from('profiles')
    .select('full_name, phone, email, is_admin, locked, avatar_url, province_code, province_name, ward_code, ward_name, address_detail')
    .eq('id', userId)
    .maybeSingle()
  if (error) return { found: false, error: true, is_admin: false, locked: false, data: null }
  if (!data) return { found: false, error: false, is_admin: false, locked: false, data: null }
  return { found: true, error: false, is_admin: !!data.is_admin, locked: !!data.locked, data }
}

function mapProfile(data: any, email: string): CustomerProfile {
  return {
    fullName: data?.full_name ?? '',
    phone: data?.phone ?? '',
    email: data?.email || email,
    avatarUrl: data?.avatar_url ?? '',
    address: {
      provinceCode: data?.province_code ?? '',
      provinceName: data?.province_name ?? '',
      wardCode: data?.ward_code ?? '',
      wardName: data?.ward_name ?? '',
      detail: data?.address_detail ?? '',
    },
  }
}

/** Nạp hồ sơ khách hàng. Trả null nếu là admin / bị khoá / bị xoá / lỗi. */
async function loadProfile(userId: string, email: string): Promise<CustomerProfile | null> {
  const row = await getProfileRow(userId)
  if (!row.found || row.is_admin || row.locked) return null
  return mapProfile(row.data, email)
}

export const useCustomer = create<CustomerState>((set, get) => ({
  ready: !isBackend,
  userId: null,
  email: '',
  profile: null,

  init: async () => {
    if (!isBackend || !supabase) { set({ ready: true }); return }
    const { data } = await supabase.auth.getSession()
    const session = data.session
    if (session) {
      const row = await getProfileRow(session.user.id)
      // Tài khoản khách bị khoá hoặc đã xoá mà còn session → đăng xuất luôn.
      if (!row.is_admin && (row.locked || (!row.found && !row.error))) {
        await supabase.auth.signOut()
        set({ userId: null, email: '', profile: null, ready: true })
      } else {
        const profile = !row.is_admin && row.found ? mapProfile(row.data, session.user.email ?? '') : null
        set(profile
          ? { userId: session.user.id, email: session.user.email ?? '', profile, ready: true }
          : { userId: null, email: '', profile: null, ready: true })
      }
    } else {
      set({ ready: true })
    }
    supabase.auth.onAuthStateChange(async (_e, s) => {
      if (!s) { set({ userId: null, email: '', profile: null }); return }
      // tránh nạp lại nếu vẫn cùng user
      if (s.user.id === get().userId) return
      const profile = await loadProfile(s.user.id, s.user.email ?? '')
      set(profile
        ? { userId: s.user.id, email: s.user.email ?? '', profile }
        : { userId: null, email: '', profile: null })
    })
  },

  register: async ({ fullName, phone, email, password }) => {
    if (!isBackend || !supabase) return { ok: false, msg: 'Chưa cấu hình Supabase (.env).' }
    if (password.length < 6) return { ok: false, msg: 'Mật khẩu cần tối thiểu 6 ký tự.' }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: fullName.trim(), phone: phone.trim() } },
    })
    if (error) {
      const msg = /already registered|exists/i.test(error.message)
        ? 'Email này đã được đăng ký. Vui lòng đăng nhập.'
        : error.message
      return { ok: false, msg }
    }
    // Email confirmation TẮT → có session ngay. BẬT → chưa có session, cần xác nhận email.
    if (data.session) {
      const profile = await loadProfile(data.user!.id, email.trim())
      set({ userId: data.user!.id, email: email.trim(), profile: profile ?? { fullName: fullName.trim(), phone: phone.trim(), email: email.trim(), avatarUrl: '', address: EMPTY_ADDRESS } })
      return { ok: true, msg: '' }
    }
    return { ok: true, msg: 'Vui lòng kiểm tra email để xác nhận tài khoản, sau đó đăng nhập.', needConfirm: true }
  },

  login: async (email, password) => {
    if (!isBackend || !supabase) return { ok: false, msg: 'Chưa cấu hình Supabase (.env).' }
    const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) return { ok: false, msg: 'Email hoặc mật khẩu không đúng.' }
    const row = await getProfileRow(data.user.id)
    // Không có hồ sơ (đã bị xoá) → báo không tồn tại.
    if (!row.found && !row.error) {
      await supabase.auth.signOut()
      return { ok: false, msg: 'Tài khoản không tồn tại hoặc đã bị xoá.' }
    }
    // Tài khoản bị khoá → báo liên hệ quản trị.
    if (row.locked) {
      await supabase.auth.signOut()
      return { ok: false, msg: 'Tài khoản đã bị khoá. Vui lòng liên hệ quản trị để được mở khoá.' }
    }
    // Tài khoản quản trị → đăng nhập ở /admin.
    if (row.is_admin) {
      await supabase.auth.signOut()
      return { ok: false, msg: 'Tài khoản này là quản trị. Vui lòng đăng nhập tại /admin.' }
    }
    const profile = mapProfile(row.data, email.trim())
    set({ userId: data.user.id, email: email.trim(), profile })
    return { ok: true, msg: '' }
  },

  logout: async () => {
    if (supabase) await supabase.auth.signOut()
    set({ userId: null, email: '', profile: null })
  },

  saveProfile: async (patch) => {
    const { userId, profile, email } = get()
    if (!supabase || !userId) return { ok: false, msg: 'Bạn chưa đăng nhập.' }
    const next: CustomerProfile = { ...(profile ?? { fullName: '', phone: '', email, avatarUrl: '', address: EMPTY_ADDRESS }), ...patch }
    const a = next.address ?? EMPTY_ADDRESS
    const { error } = await supabase.from('profiles').upsert({
      id: userId,
      full_name: next.fullName,
      phone: next.phone,
      email: next.email,
      avatar_url: next.avatarUrl ?? '',
      province_code: a.provinceCode,
      province_name: a.provinceName,
      ward_code: a.wardCode,
      ward_name: a.wardName,
      address_detail: a.detail,
      updated_at: new Date().toISOString(),
    })
    if (error) return { ok: false, msg: error.message }
    set({ profile: next })
    return { ok: true, msg: 'Đã lưu thông tin tài khoản.' }
  },

  changePassword: async (currentPass, newPass) => {
    if (!supabase) return { ok: false, msg: 'Chưa cấu hình Supabase.' }
    if (newPass.length < 8) return { ok: false, msg: 'Mật khẩu mới cần tối thiểu 8 ký tự.' }
    const emailAddr = (get().email || get().profile?.email || '').trim()
    if (!emailAddr) return { ok: false, msg: 'Không xác định được email tài khoản.' }
    // Xác minh mật khẩu hiện tại trước khi đổi.
    const { error: verr } = await supabase.auth.signInWithPassword({ email: emailAddr, password: currentPass })
    if (verr) return { ok: false, msg: 'Mật khẩu hiện tại không đúng.' }
    const { error } = await supabase.auth.updateUser({ password: newPass })
    if (error) return { ok: false, msg: error.message }
    return { ok: true, msg: 'Đã đổi mật khẩu thành công.' }
  },

  requestDelete: async () => {
    const { userId } = get()
    if (!supabase || !userId) return { ok: false, msg: 'Bạn chưa đăng nhập.' }
    const { error } = await supabase.from('profiles')
      .update({ delete_requested: true, updated_at: new Date().toISOString() })
      .eq('id', userId)
    if (error) return { ok: false, msg: error.message }
    return { ok: true, msg: 'Đã gửi yêu cầu xoá tài khoản. Quản trị sẽ xử lý sớm.' }
  },

  sendReset: async (email) => {
    if (!supabase) return { ok: false, msg: 'Chưa cấu hình Supabase.' }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/account/change-password`,
    })
    if (error) return { ok: false, msg: error.message }
    return { ok: true, msg: 'Đã gửi email hướng dẫn đặt lại mật khẩu (nếu email tồn tại).' }
  },
}))
