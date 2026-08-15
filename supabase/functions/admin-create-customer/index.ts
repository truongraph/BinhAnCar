// =====================================================================
// admin-create-customer - QUẢN TRỊ tạo nhanh 1 khách hàng (tài khoản).
// Deploy: supabase functions deploy admin-create-customer --no-verify-jwt
// =====================================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json(405, { error: 'Chỉ hỗ trợ POST' })

  try {
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    if (!jwt) return json(401, { error: 'Thiếu token đăng nhập' })

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const admin = createClient(supabaseUrl, serviceKey)

    // Chỉ quản trị viên.
    const { data: userData, error: userErr } = await admin.auth.getUser(jwt)
    if (userErr || !userData?.user) return json(401, { error: 'Phiên đăng nhập không hợp lệ' })
    const { data: prof } = await admin.from('profiles').select('is_admin').eq('id', userData.user.id).single()
    if (!prof?.is_admin) return json(403, { error: 'Chỉ quản trị viên mới được thêm khách' })

    const b = (await req.json().catch(() => ({}))) as Record<string, string>
    const email = (b.email || '').trim().toLowerCase()
    const password = b.password || ''
    if (!email || password.length < 6) return json(400, { error: 'Cần email và mật khẩu ≥ 6 ký tự' })

    // Tạo tài khoản (đã xác thực email luôn).
    const { data: created, error: cErr } = await admin.auth.admin.createUser({ email, password, email_confirm: true })
    if (cErr || !created?.user) return json(400, { error: cErr?.message || 'Không tạo được tài khoản (email có thể đã tồn tại)' })
    const id = created.user.id

    // Ghi hồ sơ khách (trigger có thể đã tạo dòng profile → upsert).
    const { error: pErr } = await admin.from('profiles').upsert({
      id, email, full_name: b.fullName || '', phone: b.phone || '', is_admin: false,
      province_code: b.provinceCode || '', province_name: b.provinceName || '',
      ward_code: b.wardCode || '', ward_name: b.wardName || '', address_detail: b.addressDetail || '',
    }, { onConflict: 'id' })
    if (pErr) return json(200, { id, email, warning: pErr.message })

    return json(200, { id, email })
  } catch (e) {
    return json(500, { error: String((e as Error)?.message ?? e) })
  }
})
