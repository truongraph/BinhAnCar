/* =====================================================================
   KHO ẢNH CLOUDFLARE R2 - PHẦN CHẠY TRÊN MÁY CHỦ
   ---------------------------------------------------------------------
   Khoá R2 (access key / secret) TUYỆT ĐỐI không được nhúng vào mã chạy ở
   trình duyệt - ai mở F12 cũng thấy, và có khoá đó là xoá sạch được kho ảnh.
   Nên mọi thao tác cần khoá đều đi qua đây:

     • sign   → cấp một đường dẫn có chữ ký, hạn 5 phút, để trình duyệt tự
                PUT thẳng tệp lên R2 (không phải đẩy tệp qua máy chủ, tránh
                giới hạn dung lượng và nhanh hơn hẳn).
     • list   → liệt kê ảnh trong kho (màn hình Thư viện ảnh của admin).
     • delete → xoá một ảnh.

   Ai gọi được? Chỉ tài khoản QUẢN TRỊ: mỗi lời gọi phải kèm phiên đăng nhập
   Supabase, máy chủ hỏi lại Supabase xem người đó là ai và có cờ is_admin không.

   Ký theo chuẩn AWS SigV4 bằng thư viện crypto có sẵn của Node - không thêm
   gói phụ thuộc nào (bộ SDK của AWS nặng gần 3MB cho đúng một việc ký chuỗi).
   ===================================================================== */

import { createHash, createHmac } from 'node:crypto'

const ACCOUNT_ID = process.env.R2_ACCOUNT_ID ?? ''
const ACCESS_KEY = process.env.R2_ACCESS_KEY_ID ?? ''
const SECRET_KEY = process.env.R2_SECRET_ACCESS_KEY ?? ''
const BUCKET = process.env.R2_BUCKET ?? ''
const PUBLIC_URL = (process.env.VITE_R2_PUBLIC_URL ?? '').replace(/\/$/, '')

const SUPABASE_URL = process.env.VITE_SUPABASE_URL ?? ''
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''

const HOST = `${ACCOUNT_ID}.r2.cloudflarestorage.com`
const REGION = 'auto'
const SERVICE = 's3'

/* ---------------- Ký AWS SigV4 ---------------- */

const sha256hex = (s: string) => createHash('sha256').update(s, 'utf8').digest('hex')
const hmac = (key: Buffer | string, data: string) => createHmac('sha256', key).update(data, 'utf8').digest()

/** Mã hoá từng đoạn đường dẫn theo đúng kiểu S3 mong đợi (dấu / giữ nguyên). */
const encPath = (p: string) =>
  p.split('/').map((seg) => encodeURIComponent(seg).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)).join('/')

function signingKey(dateStamp: string) {
  const kDate = hmac(`AWS4${SECRET_KEY}`, dateStamp)
  const kRegion = hmac(kDate, REGION)
  const kService = hmac(kRegion, SERVICE)
  return hmac(kService, 'aws4_request')
}

/**
 * Tạo đường dẫn có chữ ký (kiểu đặt chữ ký trong query) cho một thao tác.
 * `expires` tính bằng giây, tối đa 7 ngày theo chuẩn S3.
 */
function presign(method: 'PUT' | 'GET' | 'DELETE', key: string, expires = 300, extraQuery: Record<string, string> = {}) {
  const now = new Date()
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '') // 20260816T101530Z
  const dateStamp = amzDate.slice(0, 8)
  // key rỗng = thao tác trên cả bucket (liệt kê) → đường dẫn chỉ có tên bucket,
  // KHÔNG kèm dấu / ở cuối, nếu không chữ ký sẽ không khớp.
  const canonicalUri = `/${encPath(key ? `${BUCKET}/${key}` : BUCKET)}`

  const query: Record<string, string> = {
    ...extraQuery,
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${ACCESS_KEY}/${dateStamp}/${REGION}/${SERVICE}/aws4_request`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': 'host',
  }
  const canonicalQuery = Object.keys(query)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(query[k])}`)
    .join('&')

  const canonicalRequest = [
    method,
    canonicalUri,
    canonicalQuery,
    `host:${HOST}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n')

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    `${dateStamp}/${REGION}/${SERVICE}/aws4_request`,
    sha256hex(canonicalRequest),
  ].join('\n')

  const signature = createHmac('sha256', signingKey(dateStamp)).update(stringToSign, 'utf8').digest('hex')
  return `https://${HOST}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`
}

/* ---------------- Kiểm tra người gọi có phải quản trị ---------------- */

async function isAdmin(token: string): Promise<boolean> {
  if (!token || !SUPABASE_URL || !SUPABASE_KEY) return false
  try {
    const me = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${token}` },
    })
    if (!me.ok) return false
    const user = (await me.json()) as { id?: string }
    if (!user.id) return false
    // Cờ quản trị nằm ở bảng profiles - đọc bằng chính phiên của người đó.
    const prof = await fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${user.id}&select=is_admin`, {
      headers: { apikey: SUPABASE_KEY, authorization: `Bearer ${token}` },
    })
    if (!prof.ok) return false
    const rows = (await prof.json()) as { is_admin?: boolean }[]
    return rows?.[0]?.is_admin === true
  } catch {
    return false
  }
}

/* ---------------- Liệt kê tệp trong bucket ---------------- */

async function listObjects(prefix: string) {
  const url = presign('GET', '', 300, { 'list-type': '2', prefix, 'max-keys': '1000' })
  const res = await fetch(url)
  if (!res.ok) throw new Error(`R2 list lỗi ${res.status}`)
  const xml = await res.text()
  const items: { key: string; size: number; modified: string }[] = []
  for (const m of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
    const get = (tag: string) => (m[1].match(new RegExp(`<${tag}>([^<]*)</${tag}>`)) || [])[1] ?? ''
    const key = get('Key')
    if (!key || key.endsWith('/')) continue
    items.push({ key, size: Number(get('Size') || 0), modified: get('LastModified') })
  }
  return items
}

/* ---------------- Điểm vào ---------------- */

interface Req { method?: string; query: Record<string, string | string[] | undefined>; headers: Record<string, string | string[] | undefined>; body?: unknown }
interface Res { status: (n: number) => Res; json: (b: unknown) => void }

export default async function handler(req: Req, res: Res) {
  if (!ACCOUNT_ID || !ACCESS_KEY || !SECRET_KEY || !BUCKET || !PUBLIC_URL) {
    res.status(500).json({ error: 'Chưa cấu hình R2 (thiếu biến môi trường R2_*).' })
    return
  }

  const auth = String(req.headers.authorization ?? '')
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : ''
  if (!(await isAdmin(token))) {
    res.status(401).json({ error: 'Chỉ tài khoản quản trị mới được thao tác với kho ảnh.' })
    return
  }

  const body = (typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body ?? {}) as Record<string, string>
  const action = String(req.query.action ?? body.action ?? '')

  try {
    if (action === 'sign') {
      const key = String(body.key ?? '')
      // Chặn đường dẫn lạ (../ hay / ở đầu) để không ghi ra ngoài thư mục cho phép.
      if (!key || key.includes('..') || key.startsWith('/')) {
        res.status(400).json({ error: 'Tên tệp không hợp lệ.' })
        return
      }
      res.status(200).json({ uploadUrl: presign('PUT', key), publicUrl: `${PUBLIC_URL}/${key}` })
      return
    }

    if (action === 'list') {
      const items = await listObjects(String(req.query.prefix ?? body.prefix ?? ''))
      res.status(200).json({
        files: items.map((i) => ({ ...i, url: `${PUBLIC_URL}/${i.key}` })),
      })
      return
    }

    if (action === 'delete') {
      const key = String(body.key ?? '')
      if (!key) { res.status(400).json({ error: 'Thiếu tên tệp cần xoá.' }); return }
      const del = await fetch(presign('DELETE', key), { method: 'DELETE' })
      if (!del.ok && del.status !== 404) { res.status(502).json({ error: `Xoá không được (${del.status}).` }); return }
      res.status(200).json({ ok: true })
      return
    }

    res.status(400).json({ error: 'Thao tác không hợp lệ.' })
  } catch (e) {
    res.status(500).json({ error: (e as Error).message })
  }
}
