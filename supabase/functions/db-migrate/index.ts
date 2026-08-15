// =====================================================================
// db-migrate - chạy các file migrate (.sql) lên Postgres của Supabase.
// Gọi từ trang admin "Đồng bộ CSDL". Chỉ QUẢN TRỊ VIÊN mới chạy được.
//
// Deploy: supabase functions deploy db-migrate --no-verify-jwt
//   (KHÔNG cần đặt secret - SUPABASE_DB_URL đã có sẵn cho Edge Function.)
// =====================================================================
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import * as postgres from 'https://deno.land/x/postgres@v0.17.0/mod.ts'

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
    // 1) Xác thực: bắt buộc là quản trị viên.
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    if (!jwt) return json(401, { error: 'Thiếu token đăng nhập' })

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    const admin = createClient(supabaseUrl, serviceKey)

    const { data: userData, error: userErr } = await admin.auth.getUser(jwt)
    if (userErr || !userData?.user) return json(401, { error: 'Phiên đăng nhập không hợp lệ' })
    const { data: prof } = await admin.from('profiles').select('is_admin').eq('id', userData.user.id).single()
    if (!prof?.is_admin) return json(403, { error: 'Chỉ quản trị viên mới được đồng bộ CSDL' })

    // 2) Kết nối Postgres (SUPABASE_DB_URL do Supabase tự cấp).
    const dbUrl = Deno.env.get('SUPABASE_DB_URL')
    if (!dbUrl) return json(500, { error: 'Không tìm thấy SUPABASE_DB_URL trong môi trường Edge Function.' })

    const body = (await req.json().catch(() => ({}))) as { files?: { name: string; sql: string }[] }
    const files = (body.files ?? []).filter((f) => f?.sql?.trim())
    if (!files.length) return json(400, { error: 'Không có file SQL để chạy' })

    // 3) Chạy lần lượt từng file (idempotent nên chạy lại an toàn).
    const pool = new postgres.Pool(dbUrl, 2, true)
    const results: { name: string; ok: boolean; error?: string }[] = []
    for (const f of files) {
      const conn = await pool.connect()
      try {
        await conn.queryArray(f.sql)
        results.push({ name: f.name, ok: true })
      } catch (e) {
        results.push({ name: f.name, ok: false, error: String((e as Error)?.message ?? e) })
      } finally {
        conn.release()
      }
    }
    await pool.end()
    return json(200, { results })
  } catch (e) {
    return json(500, { error: String((e as Error)?.message ?? e) })
  }
})
