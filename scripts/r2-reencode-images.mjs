/* =====================================================================
   NÉN LẠI TOÀN BỘ ẢNH ĐANG NẰM TRÊN R2
   ---------------------------------------------------------------------
   Ảnh cũ tải lên từ thời còn dùng Supabase nên nặng trung bình ~196KB (JPEG
   1600px). Trang chủ tải chừng 40 tấm là mất gần 9MB - trên 4G thì rất lâu.

   Script tải từng ảnh về, vẽ lại bằng Chromium (Playwright, không cài thêm thư
   viện xử lý ảnh) rồi xuất WebP 1200px và đẩy lên R2 với TÊN MỚI (đuôi .webp),
   cuối cùng đổi link trong cơ sở dữ liệu.

   Vì sao đặt tên mới thay vì ghi đè: ảnh trên R2 đang gắn Cache-Control một năm
   kèm "immutable" - ghi đè lên cùng tên thì Cloudflare và trình duyệt vẫn phục
   vụ bản cũ suốt cả năm. Tên mới thì có hiệu lực ngay.

   Chạy:
     node scripts/r2-reencode-images.mjs           → xem trước vài tấm
     node scripts/r2-reencode-images.mjs --apply   → làm thật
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
const MAX_DIM = 1200
const QUALITY = 0.8

const SB_URL = (process.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, '')
const SB_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY ?? ''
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
if (APPLY && !SB_KEY.startsWith('sb_secret_') && !SB_KEY.includes('service_role')) {
  try {
    const role = JSON.parse(Buffer.from(SB_KEY.split('.')[1], 'base64').toString()).role
    if (role !== 'service_role') throw new Error()
  } catch {
    console.error('SUPABASE_SERVICE_ROLE_KEY phải là khoá bí mật thì mới đổi được link trong CSDL.')
    process.exit(1)
  }
}

/* ---------------- Ký SigV4 ---------------- */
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

const sb = async (path, init = {}) => {
  const res = await fetch(`${SB_URL}${path}`, {
    ...init,
    headers: { apikey: SB_KEY, authorization: `Bearer ${SB_KEY}`, 'content-type': 'application/json', ...(init.headers ?? {}) },
  })
  if (!res.ok) throw new Error(`${path} → ${res.status} ${(await res.text()).slice(0, 150)}`)
  return res.status === 204 ? null : res.json()
}

const kb = (n) => Math.round(n / 1024)

async function main() {
  const keys = (await listAll()).filter((k) => /\.(jpe?g|png|webp)$/i.test(k))
  console.log(`${keys.length} ảnh trên R2. ${APPLY ? 'CHẠY THẬT' : 'CHẠY THỬ (chỉ 5 tấm đầu, không ghi gì)'}\n`)

  const browser = await chromium.launch()
  const page = await browser.newPage()
  const todo = APPLY ? keys : keys.slice(0, 5)

  const map = []          // [url cũ, url mới]
  let oldBytes = 0, newBytes = 0, skipped = 0, failed = 0

  for (const [i, key] of todo.entries()) {
    const url = `${R2.publicUrl}/${key.split('/').map(encodeURIComponent).join('/')}`
    try {
      const got = await fetch(url)
      if (!got.ok) throw new Error(`tải về ${got.status}`)
      const src = Buffer.from(await got.arrayBuffer())

      const out = await page.evaluate(async ({ b64, type, maxDim, quality }) => {
        const img = new Image()
        await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = `data:${type};base64,${b64}` })
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
        const c = document.createElement('canvas')
        c.width = Math.round(img.width * scale)
        c.height = Math.round(img.height * scale)
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
        const blob = await new Promise((r) => c.toBlob(r, 'image/webp', quality))
        const buf = new Uint8Array(await blob.arrayBuffer())
        let s = ''
        for (const x of buf) s += String.fromCharCode(x)
        return { data: btoa(s), w: c.width, h: c.height }
      }, { b64: src.toString('base64'), type: got.headers.get('content-type') ?? 'image/jpeg', maxDim: MAX_DIM, quality: QUALITY })

      const buf = Buffer.from(out.data, 'base64')
      // Nén xong mà không nhẹ hơn đáng kể (>10%) thì giữ nguyên ảnh cũ.
      if (buf.length > src.length * 0.9) { skipped++; continue }

      const newKey = key.replace(/\.[^./]+$/, '') + '.webp'
      oldBytes += src.length
      newBytes += buf.length

      if (!APPLY) {
        console.log(`  ${key} → ${kb(src.length)}KB sẽ còn ${kb(buf.length)}KB (${out.w}×${out.h})`)
        continue
      }
      if (newKey !== key) {
        const put = await fetch(presign('PUT', newKey), {
          method: 'PUT',
          headers: { 'content-type': 'image/webp', 'cache-control': 'public, max-age=31536000, immutable' },
          body: buf,
        })
        if (!put.ok) throw new Error(`đẩy lên ${put.status}`)
        map.push([url, `${R2.publicUrl}/${newKey.split('/').map(encodeURIComponent).join('/')}`])
      }
      process.stdout.write(`\r  đã nén ${i + 1}/${todo.length}…`)
    } catch (e) {
      failed++
      console.warn(`\n  LỖI ${key}: ${e.message}`)
    }
  }
  await browser.close()

  console.log(`\n${kb(oldBytes)}KB → ${kb(newBytes)}KB (giảm ${oldBytes ? Math.round((1 - newBytes / oldBytes) * 100) : 0}%) · giữ nguyên ${skipped} · lỗi ${failed}`)
  if (!APPLY) { console.log('\nChạy lại kèm --apply để làm thật.'); return }

  /* Đổi link trong CSDL */
  const TABLES = ['car_images', 'posts', 'brands', 'site_settings', 'gallery_images']
  const swap = (v) => {
    const isObj = typeof v === 'object'
    let t = isObj ? JSON.stringify(v) : String(v)
    let changed = false
    for (const [from, to] of map) if (t.includes(from)) { t = t.split(from).join(to); changed = true }
    return changed ? { value: isObj ? JSON.parse(t) : t, changed } : { value: v, changed: false }
  }
  let touched = 0
  const backup = []
  for (const table of TABLES) {
    let rows
    try { rows = await sb(`/rest/v1/${table}?select=*`) } catch { continue }
    for (const row of rows ?? []) {
      const patch = {}, old = {}
      for (const col of Object.keys(row)) {
        const v = row[col]
        if (v == null || (typeof v !== 'string' && typeof v !== 'object')) continue
        const r = swap(v)
        if (r.changed) { patch[col] = r.value; old[col] = v }
      }
      if (!Object.keys(patch).length) continue
      backup.push({ table, id: row.id, old })
      await sb(`/rest/v1/${table}?id=eq.${row.id}`, { method: 'PATCH', body: JSON.stringify(patch), headers: { Prefer: 'return=representation' } })
      touched++
    }
  }
  const file = `backup-reencode-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`
  writeFileSync(file, JSON.stringify({ map, backup }, null, 2))
  console.log(`Đã đổi link ở ${touched} bản ghi. Sao lưu: ${file}`)
}

main().catch((e) => { console.error('HỎNG:', e.message); process.exit(1) })
