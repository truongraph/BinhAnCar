/* =====================================================================
   ĐƯA LOGO HÃNG XE TỪ CDN NGOÀI VỀ KHO ẢNH R2
   ---------------------------------------------------------------------
   45/46 logo hãng đang trỏ sang cdn.jsdelivr.net - một kho ảnh mở của người
   khác. Ba cái dở:
     · CHẬM: đo thật là 1,04 giây, trong khi ảnh trên R2 của mình chỉ 0,22-0,32
       giây. Dải logo nằm giữa trang chủ nên khách thấy rõ.
     · PHỤ THUỘC: kho đó là repo GitHub của một cá nhân. Người ta đổi tên thư
       mục, xoá repo, hay jsdelivr chặn là toàn bộ logo trắng hết.
     · Không kiểm soát được định dạng/kích thước.

   Script tải từng logo về, đẩy lên R2 rồi đổi link trong cơ sở dữ liệu.

   Chạy:
     node scripts/move-brand-logos-to-r2.mjs           → xem trước
     node scripts/move-brand-logos-to-r2.mjs --apply   → làm thật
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

const brands = await sb('/rest/v1/brands?select=id,name,logo')
const todo = brands.filter((b) => b.logo && !b.logo.startsWith(R2.publicUrl))
console.log(`${brands.length} hãng · ${todo.length} logo còn nằm ngoài R2`)
console.log(APPLY ? 'CHẠY THẬT\n' : 'CHẠY THỬ (không ghi gì)\n')

if (APPLY) writeFileSync(`backup-brands-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.json`, JSON.stringify(brands, null, 2))

let ok = 0, fail = 0
for (const b of todo) {
  try {
    const res = await fetch(b.logo)
    if (!res.ok) throw new Error(`tải về ${res.status}`)
    const buf = Buffer.from(await res.arrayBuffer())
    const type = res.headers.get('content-type') || 'image/png'
    const ext = /webp/.test(type) ? 'webp' : /svg/.test(type) ? 'svg' : /jpe?g/.test(type) ? 'jpg' : 'png'
    const key = `brands/${createHash('sha256').update(buf).digest('hex').slice(0, 16)}.${ext}`

    if (APPLY) {
      const put = await fetch(presign('PUT', key), {
        method: 'PUT',
        headers: { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable' },
        body: buf,
      })
      if (!put.ok) throw new Error(`đẩy lên ${put.status}`)
      const upd = await sb(`/rest/v1/brands?id=eq.${b.id}`, {
        method: 'PATCH',
        headers: { prefer: 'return=representation' },
        body: JSON.stringify({ logo: `${R2.publicUrl}/${key}` }),
      })
      if (!upd?.length) throw new Error('CSDL không ghi được dòng nào')
    }
    ok++
    console.log(`  ${b.name.padEnd(22)} ${Math.round(buf.length / 1024)}KB → ${key}`)
  } catch (e) {
    fail++
    console.warn(`  ! ${b.name}: ${e.message}`)
  }
}
console.log(`\nXong: ${ok} logo${fail ? `, lỗi ${fail}` : ''}.`)
if (!APPLY) console.log('Chạy lại với --apply để làm thật.')
