/* =====================================================================
   TẠO ẢNH XEM TRƯỚC KHI CHIA SẺ (JPEG 1200×630)
   ---------------------------------------------------------------------
   VẤN ĐỀ: toàn bộ ảnh trên web đã nén sang WebP cho nhẹ, nhưng ZALO chỉ nhận
   JPG/JPEG/PNG, còn Facebook thì lúc đọc được lúc không. Hậu quả: dán link xe
   hay link bài viết ra Zalo/Messenger thì khung xem trước có tiêu đề, có giá,
   nhưng CHỖ ẢNH TRỐNG TRƠN.

   CÁCH LÀM: mỗi ảnh trong cars/ và posts/ được dựng thêm một BẢN SONG SINH dạng
   JPEG đặt ở thư mục og/, cùng tên:

       cars/5d288452201745b7.webp   →   og/5d288452201745b7.jpg

   Kích thước cố định 1200×630 - đúng khung xem trước của Facebook/Zalo, nhờ vậy
   middleware khai luôn được og:image:width/height mà không phải đo từng tấm.
   Website vẫn dùng bản WebP nhẹ như cũ; bản JPEG CHỈ dành cho thẻ chia sẻ.

   Ảnh mới tải lên từ trang quản trị đã tự sinh bản này (xem src/lib/r2.ts).
   Script này chỉ để bù cho đống ảnh có sẵn từ trước.

   Chạy:
     node scripts/make-og-images.mjs           → xem trước, không ghi gì
     node scripts/make-og-images.mjs --apply   → làm thật
   ===================================================================== */

import { readFileSync, existsSync, writeFileSync } from 'node:fs'
import { createHash, createHmac } from 'node:crypto'
const { chromium } = await import('file:///C:/Users/Admin/node_modules/playwright/index.mjs')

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
const W = 1200
const H = 630
const QUALITY = 0.86
const BG = '#011F52'

const R2 = {
  account: process.env.R2_ACCOUNT_ID ?? '',
  access: process.env.R2_ACCESS_KEY_ID ?? '',
  secret: process.env.R2_SECRET_ACCESS_KEY ?? '',
  bucket: process.env.R2_BUCKET ?? '',
  publicUrl: (process.env.VITE_R2_PUBLIC_URL ?? '').replace(/\/$/, ''),
}
if (!R2.account || !R2.access || !R2.secret || !R2.bucket || !R2.publicUrl) {
  console.error('Thiếu cấu hình R2 trong .env'); process.exit(1)
}

/* ---------------- Ký SigV4 (giống r2-reencode-images.mjs) ---------------- */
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
    'X-Amz-Date': amzDate, 'X-Amz-Expires': '900', 'X-Amz-SignedHeaders': 'host',
  }
  const cq = Object.keys(query).sort().map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(query[k])}`).join('&')
  const canonical = [method, uri, cq, `host:${HOST}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n')
  const sts = ['AWS4-HMAC-SHA256', amzDate, `${dateStamp}/auto/s3/aws4_request`, sha256hex(canonical)].join('\n')
  const kSign = hmac(hmac(hmac(hmac(`AWS4${R2.secret}`, dateStamp), 'auto'), 's3'), 'aws4_request')
  return `https://${HOST}${uri}?${cq}&X-Amz-Signature=${createHmac('sha256', kSign).update(sts, 'utf8').digest('hex')}`
}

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

const kb = (n) => `${Math.round(n / 1024)}KB`

/** Vẽ lại một tấm ảnh thành JPEG 1200×630 bằng Chromium. */
async function toCard(page, buf, mime) {
  const b64 = Buffer.from(buf).toString('base64')
  const out = await page.evaluate(async ({ b64, mime, W, H, QUALITY, BG }) => {
    const img = new Image()
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = `data:${mime};base64,${b64}` })
    const c = document.createElement('canvas')
    c.width = W; c.height = H
    const ctx = c.getContext('2d')
    ctx.fillStyle = BG
    ctx.fillRect(0, 0, W, H)
    // Phủ kín khung: ảnh xe thường 4:3, để nguyên tỉ lệ thì thừa hai dải màu.
    const scale = Math.max(W / img.width, H / img.height)
    const w = img.width * scale, h = img.height * scale
    ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h)
    const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', QUALITY))
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let s = ''
    for (const x of bytes) s += String.fromCharCode(x)
    return btoa(s)
  }, { b64, mime, W, H, QUALITY, BG })
  return Buffer.from(out, 'base64')
}

/** Ảnh ĐANG ĐƯỢC DÙNG theo cơ sở dữ liệu (chỉ đọc, dùng khoá công khai).
 *  Kho R2 còn sót nhiều ảnh cũ từ đợt nén lại - dựng ảnh chia sẻ cho chúng chỉ
 *  tốn công và tốn dung lượng, mà hai bản .jpg/.webp cùng tên còn đè lên nhau. */
async function usedKeys() {
  const url = (process.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '')
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? process.env.VITE_SUPABASE_ANON_KEY ?? ''
  const get = async (p) => {
    const r = await fetch(`${url}/rest/v1/${p}`, { headers: { apikey: key, authorization: `Bearer ${key}` } })
    if (!r.ok) throw new Error(`${p} → ${r.status}`)
    return r.json()
  }
  const [imgs, posts] = await Promise.all([
    get('car_images?select=url'),
    get('posts?select=cover_url'),
  ])
  const out = new Set()
  for (const u of [...imgs.map((i) => i.url), ...posts.map((p) => p.cover_url)]) {
    if (!u || !u.startsWith(`${R2.publicUrl}/`)) continue
    const k = u.slice(R2.publicUrl.length + 1)
    if (/^(cars|posts)\/[^/]+\.(jpe?g|png|webp)$/i.test(k)) out.add(k)
  }
  return [...out]
}

async function main() {
  const keys = await listAll()
  const source = await usedKeys()
  const done = new Set(keys.filter((k) => k.startsWith('og/')).map((k) => k.slice(3).replace(/\.jpg$/i, '')))
  const todo = source.filter((k) => !done.has(k.split('/')[1].replace(/\.\w+$/, '')))

  console.log(`${source.length} ảnh xe/bài viết · đã có sẵn ${done.size} ảnh chia sẻ · cần tạo ${todo.length}`)
  console.log(APPLY ? 'CHẠY THẬT\n' : 'CHẠY THỬ (chỉ 3 tấm đầu, không ghi gì)\n')

  const list = APPLY ? todo : todo.slice(0, 3)
  const browser = await chromium.launch()
  const page = await browser.newPage()
  let ok = 0, fail = 0, bytes = 0

  for (const key of list) {
    try {
      const res = await fetch(`${R2.publicUrl}/${key}`)
      if (!res.ok) throw new Error(`tải về lỗi ${res.status}`)
      const buf = Buffer.from(await res.arrayBuffer())
      const card = await toCard(page, buf, res.headers.get('content-type') || 'image/webp')
      const dest = `og/${key.split('/')[1].replace(/\.\w+$/, '')}.jpg`

      if (APPLY) {
        const put = await fetch(presign('PUT', dest), {
          method: 'PUT',
          headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable' },
          body: card,
        })
        if (!put.ok) throw new Error(`đẩy lên lỗi ${put.status}`)
      }
      bytes += card.length
      ok++
      console.log(`  ${key} → ${dest}  (${kb(card.length)})`)
    } catch (e) {
      fail++
      console.warn(`  ! ${key}: ${e.message}`)
    }
  }

  /* Ảnh mặc định cho các trang cố định (trang chủ, giới thiệu, liên hệ…): lấy
     /public/nen.png cắt về đúng 1200×630 rồi lưu thành /public/og-default.jpg -
     nhờ vậy MỌI trang đều chia sẻ ra ảnh JPEG đúng khung. */
  if (existsSync('public/nen.png')) {
    const card = await toCard(page, readFileSync('public/nen.png'), 'image/png')
    if (APPLY) writeFileSync('public/og-default.jpg', card)
    console.log(`\n  public/og-default.jpg (${kb(card.length)})${APPLY ? '' : ' - chạy thử, chưa ghi'}`)
  }

  await browser.close()
  console.log(`\nXong: ${ok} tấm${fail ? `, lỗi ${fail}` : ''}, tổng ${kb(bytes)}.`)
  if (!APPLY) console.log('Chạy lại với --apply để làm thật.')
}

main().catch((e) => { console.error(e); process.exit(1) })
