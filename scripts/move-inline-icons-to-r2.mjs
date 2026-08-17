/* =====================================================================
   ĐƯA ẢNH DÁN THẲNG TRONG CẤU HÌNH RA KHO ẢNH R2
   ---------------------------------------------------------------------
   Hai biểu tượng Zalo và Facebook đang được lưu dưới dạng data:image/... nằm
   NGAY TRONG bảng cấu hình website - cộng lại 13KB. Chỗ đó tốn kém hơn nhiều so
   với một tấm ảnh bình thường, vì cấu hình được:
     · nhúng thẳng vào HTML của MỌI trang (để trang vẽ được ngay), và
     · tải lại mỗi lượt xem để bắt kịp thay đổi trong trang quản trị.
   Nghĩa là 13KB đó đi theo từng lượt xem trang, không bao giờ được lưu đệm.

   Chuyển ra R2 thì trình duyệt tải một lần rồi nhớ luôn cả năm, còn cấu hình
   chỉ còn giữ một đường dẫn ngắn.

   Chạy:
     node scripts/move-inline-icons-to-r2.mjs           → xem trước
     node scripts/move-inline-icons-to-r2.mjs --apply   → làm thật
   ===================================================================== */

import { readFileSync, existsSync, writeFileSync } from 'node:fs'
import { createHash, createHmac } from 'node:crypto'

if (existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
    if (!line || line.trimStart().startsWith('#')) continue
    const i = line.indexOf('=')
    if (i < 0) continue
    const k = line.slice(0, i).trim()
    if (!process.env[k]) process.env[k] = line.slice(i + 1).trim()
  }
}

const APPLY = process.argv.includes('--apply')
const SB_URL = (process.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '')
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''
const R2 = {
  account: process.env.R2_ACCOUNT_ID ?? '',
  access: process.env.R2_ACCESS_KEY_ID ?? '',
  secret: process.env.R2_SECRET_ACCESS_KEY ?? '',
  bucket: process.env.R2_BUCKET ?? '',
  publicUrl: (process.env.VITE_R2_PUBLIC_URL ?? '').replace(/\/$/, ''),
}
if (!SB_KEY || !R2.account) { console.error('Thiếu cấu hình trong .env'); process.exit(1) }

/* ---------------- Ký SigV4 ---------------- */
const HOST = `${R2.account}.r2.cloudflarestorage.com`
const hmac = (k, d) => createHmac('sha256', k).update(d, 'utf8').digest()
const sha = (s) => createHash('sha256').update(s, 'utf8').digest('hex')
function presign(method, key) {
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '')
  const date = amzDate.slice(0, 8)
  const uri = '/' + `${R2.bucket}/${key}`.split('/').map(encodeURIComponent).join('/')
  const q = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${R2.access}/${date}/auto/s3/aws4_request`,
    'X-Amz-Date': amzDate, 'X-Amz-Expires': '600', 'X-Amz-SignedHeaders': 'host',
  }
  const cq = Object.keys(q).sort().map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(q[k])}`).join('&')
  const canonical = [method, uri, cq, `host:${HOST}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n')
  const sts = ['AWS4-HMAC-SHA256', amzDate, `${date}/auto/s3/aws4_request`, sha(canonical)].join('\n')
  const kk = hmac(hmac(hmac(hmac(`AWS4${R2.secret}`, date), 'auto'), 's3'), 'aws4_request')
  return `https://${HOST}${uri}?${cq}&X-Amz-Signature=${createHmac('sha256', kk).update(sts, 'utf8').digest('hex')}`
}

const sb = async (path, init = {}) => {
  const res = await fetch(`${SB_URL}${path}`, {
    ...init,
    headers: { apikey: SB_KEY, authorization: `Bearer ${SB_KEY}`, 'content-type': 'application/json', ...(init.headers ?? {}) },
  })
  if (!res.ok) throw new Error(`${path} → ${res.status} ${(await res.text()).slice(0, 200)}`)
  return res.status === 204 ? null : res.json()
}

/** Các trường trong cấu hình có thể chứa ảnh dán thẳng. */
const FIELDS = ['zaloIcon', 'facebookIcon', 'logo', 'faviconUrl', 'heroImage']

const [row] = await sb('/rest/v1/site_settings?id=eq.1&select=data')
const data = row.data
const before = JSON.stringify(data).length

// Sao lưu trước khi động vào - có gì còn dán lại được.
const backup = `backup-settings-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.json`
if (APPLY) writeFileSync(backup, JSON.stringify(data, null, 2))

const kb = (n) => `${(n / 1024).toFixed(1)}KB`
let moved = 0

for (const field of FIELDS) {
  const v = data[field]
  if (typeof v !== 'string' || !v.startsWith('data:image/')) continue
  const m = /^data:image\/(\w+);base64,(.+)$/s.exec(v)
  if (!m) { console.log(`  ${field}: không đọc được, bỏ qua`); continue }

  const ext = m[1] === 'jpeg' ? 'jpg' : m[1]
  const buf = Buffer.from(m[2], 'base64')
  const name = createHash('sha256').update(buf).digest('hex').slice(0, 16)
  const key = `site/${name}.${ext}`

  console.log(`  ${field}: ${kb(v.length)} dán thẳng → ${key} (${kb(buf.length)})`)
  if (!APPLY) continue

  const put = await fetch(presign('PUT', key), {
    method: 'PUT',
    headers: { 'content-type': `image/${m[1]}`, 'cache-control': 'public, max-age=31536000, immutable' },
    body: buf,
  })
  if (!put.ok) throw new Error(`đẩy lên R2 lỗi ${put.status}`)
  data[field] = `${R2.publicUrl}/${key}`
  moved++
}

if (!moved) {
  console.log(APPLY ? '\nKhông có gì để chuyển.' : '\nChạy lại với --apply để làm thật.')
  process.exit(0)
}

/* Prefer: return=representation để BIẾT CHẮC là đã ghi được - RLS chặn thì
   PostgREST vẫn trả 200 nhưng sửa 0 dòng, im lặng như không có gì. */
const updated = await sb('/rest/v1/site_settings?id=eq.1', {
  method: 'PATCH',
  headers: { prefer: 'return=representation' },
  body: JSON.stringify({ data }),
})
if (!updated?.length) throw new Error('CSDL không ghi được dòng nào (kiểm tra lại khoá bí mật).')

const after = JSON.stringify(updated[0].data).length
console.log(`\nXong: chuyển ${moved} ảnh. Cấu hình ${kb(before)} → ${kb(after)} (giảm ${kb(before - after)}).`)
console.log(`Bản sao lưu: ${backup}`)
