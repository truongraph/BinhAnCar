/* =====================================================================
   GẮN CACHE-CONTROL CHO ẢNH ĐÃ NẰM TRÊN R2
   ---------------------------------------------------------------------
   Ảnh chuyển sang bằng script cũ không có tiêu đề Cache-Control, nên Cloudflare
   KHÔNG lưu đệm ở biên (kiểm tra thấy cf-cache-status: DYNAMIC) - mỗi lượt xem
   đều phải chạy về tận kho R2, mở bằng mạng di động là thấy chậm rõ.

   Script này tải từng ảnh về rồi đẩy lên lại kèm:
       Cache-Control: public, max-age=31536000, immutable
   Nội dung ảnh không đổi, chỉ thêm tiêu đề. Tên tệp sinh ngẫu nhiên (sửa ảnh là
   ra tên khác) nên đặt hạn một năm hoàn toàn an toàn.

   Chạy:  node scripts/r2-set-cache.mjs
   ===================================================================== */

import { readFileSync, existsSync } from 'node:fs'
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

const R2 = {
  account: process.env.R2_ACCOUNT_ID ?? '',
  access: process.env.R2_ACCESS_KEY_ID ?? '',
  secret: process.env.R2_SECRET_ACCESS_KEY ?? '',
  bucket: process.env.R2_BUCKET ?? '',
  publicUrl: (process.env.VITE_R2_PUBLIC_URL ?? '').replace(/\/$/, ''),
}
for (const [k, v] of Object.entries(R2)) {
  if (!v) { console.error(`Thiếu cấu hình R2: ${k}`); process.exit(1) }
}

const HOST = `${R2.account}.r2.cloudflarestorage.com`
const hmac = (k, d) => createHmac('sha256', k).update(d, 'utf8').digest()
const sha256hex = (s) => createHash('sha256').update(s, 'utf8').digest('hex')

function presign(method, key, extraQuery = {}) {
  const amzDate = new Date().toISOString().replace(/[:-]|\.\d{3}/g, '')
  const dateStamp = amzDate.slice(0, 8)
  const uri = '/' + (key ? `${R2.bucket}/${key}` : R2.bucket).split('/').map(encodeURIComponent).join('/')
  const query = {
    ...extraQuery,
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${R2.access}/${dateStamp}/auto/s3/aws4_request`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': '900',
    'X-Amz-SignedHeaders': 'host',
  }
  const cq = Object.keys(query).sort().map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(query[k])}`).join('&')
  const canonical = [method, uri, cq, `host:${HOST}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n')
  const sts = ['AWS4-HMAC-SHA256', amzDate, `${dateStamp}/auto/s3/aws4_request`, sha256hex(canonical)].join('\n')
  const kSign = hmac(hmac(hmac(hmac(`AWS4${R2.secret}`, dateStamp), 'auto'), 's3'), 'aws4_request')
  const sig = createHmac('sha256', kSign).update(sts, 'utf8').digest('hex')
  return `https://${HOST}${uri}?${cq}&X-Amz-Signature=${sig}`
}

/** Liệt kê toàn bộ tệp trong bucket (phân trang bằng continuation-token). */
async function listAll() {
  const keys = []
  let token
  do {
    const q = { 'list-type': '2', 'max-keys': '1000', ...(token ? { 'continuation-token': token } : {}) }
    const res = await fetch(presign('GET', '', q))
    if (!res.ok) throw new Error(`Liệt kê lỗi ${res.status}`)
    const xml = await res.text()
    for (const m of xml.matchAll(/<Key>([^<]+)<\/Key>/g)) keys.push(m[1])
    token = (xml.match(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/) || [])[1]
  } while (token)
  return keys
}

const CACHE = 'public, max-age=31536000, immutable'

async function main() {
  const keys = await listAll()
  console.log(`Có ${keys.length} tệp trên R2. Bắt đầu gắn Cache-Control…`)

  let done = 0
  let skipped = 0
  let failed = 0
  for (const key of keys) {
    try {
      const url = `${R2.publicUrl}/${key.split('/').map(encodeURIComponent).join('/')}`
      const head = await fetch(url, { method: 'HEAD' })
      if (head.headers.get('cache-control')) { skipped++; continue } // đã có rồi

      const got = await fetch(url)
      if (!got.ok) throw new Error(`tải về lỗi ${got.status}`)
      const buf = Buffer.from(await got.arrayBuffer())
      const put = await fetch(presign('PUT', key), {
        method: 'PUT',
        headers: {
          'content-type': got.headers.get('content-type') ?? 'application/octet-stream',
          'cache-control': CACHE,
        },
        body: buf,
      })
      if (!put.ok) throw new Error(`đẩy lên lỗi ${put.status}`)
      done++
      process.stdout.write(`\r  đã xử lý ${done + skipped}/${keys.length}…`)
    } catch (e) {
      failed++
      console.warn(`\n  LỖI ${key}: ${e.message}`)
    }
  }
  console.log(`\nXong: gắn mới ${done} · đã có sẵn ${skipped} · lỗi ${failed}`)
}

main().catch((e) => { console.error('HỎNG:', e.message); process.exit(1) })
