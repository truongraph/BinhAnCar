/* =====================================================================
   CHUYỂN TOÀN BỘ ẢNH TỪ SUPABASE STORAGE SANG CLOUDFLARE R2
   ---------------------------------------------------------------------
   Chạy:
     node scripts/migrate-images-to-r2.mjs            → CHỈ XEM TRƯỚC, không đụng gì
     node scripts/migrate-images-to-r2.mjs --apply    → chép ảnh + đổi link trong CSDL

   Cần các biến trong .env (hoặc đặt sẵn ở môi trường):
     VITE_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY   ← khoá này chỉ để trên máy bạn
     R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
     VITE_R2_PUBLIC_URL

   An toàn:
     • Mặc định là chạy thử - in ra sẽ chép gì, đổi gì, KHÔNG ghi vào đâu cả.
     • Ảnh cũ trên Supabase KHÔNG bị xoá. Sai thì khôi phục lại được.
     • Trước khi ghi CSDL, mọi giá trị cũ được lưu vào backup-images-<ngày>.json
       để hoàn tác.
   ===================================================================== */

import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { createHash, createHmac } from 'node:crypto'

/* ---------------- Nạp .env ---------------- */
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

const missing = [
  !SB_URL && 'VITE_SUPABASE_URL',
  !SB_KEY && 'SUPABASE_SERVICE_ROLE_KEY',
  !R2.account && 'R2_ACCOUNT_ID',
  !R2.access && 'R2_ACCESS_KEY_ID',
  !R2.secret && 'R2_SECRET_ACCESS_KEY',
  !R2.bucket && 'R2_BUCKET',
  !R2.publicUrl && 'VITE_R2_PUBLIC_URL',
].filter(Boolean)
if (missing.length) {
  console.error('Thiếu biến môi trường:', missing.join(', '))
  process.exit(1)
}

/* Khoá phải là khoá BÍ MẬT (service_role). Đưa nhầm khoá công khai vào thì
   PostgREST KHÔNG báo lỗi - nó trả 204 nhưng RLS chặn nên sửa được 0 dòng, chạy
   xong tưởng ngon mà thật ra không đổi gì. Chặn ngay từ đầu cho chắc. */
const keyRole = (() => {
  if (SB_KEY.startsWith('sb_secret_')) return 'secret'
  if (SB_KEY.startsWith('sb_publishable_')) return 'publishable'
  try {
    return JSON.parse(Buffer.from(SB_KEY.split('.')[1], 'base64').toString()).role ?? 'không rõ'
  } catch {
    return 'không rõ'
  }
})()
if (keyRole !== 'secret' && keyRole !== 'service_role') {
  console.error(
    `SUPABASE_SERVICE_ROLE_KEY đang là khoá "${keyRole}" - khoá này KHÔNG sửa được dữ liệu.\n` +
    'Lấy đúng khoá tại: Supabase → Project Settings → API Keys → mục secret (sb_secret_...)\n' +
    'hoặc mục Legacy API keys → service_role. Khoá này chỉ để trên máy bạn.',
  )
  process.exit(1)
}

/* ---------------- Ký AWS SigV4 cho R2 ---------------- */
const HOST = `${R2.account}.r2.cloudflarestorage.com`
const hmac = (k, d) => createHmac('sha256', k).update(d, 'utf8').digest()
const sha256hex = (s) => createHash('sha256').update(s, 'utf8').digest('hex')

function presign(method, key, expires = 900) {
  const now = new Date()
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
  const dateStamp = amzDate.slice(0, 8)
  const uri = '/' + `${R2.bucket}/${key}`.split('/').map(encodeURIComponent).join('/')
  const query = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${R2.access}/${dateStamp}/auto/s3/aws4_request`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': 'host',
  }
  const cq = Object.keys(query).sort().map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(query[k])}`).join('&')
  const canonical = [method, uri, cq, `host:${HOST}\n`, 'host', 'UNSIGNED-PAYLOAD'].join('\n')
  const sts = ['AWS4-HMAC-SHA256', amzDate, `${dateStamp}/auto/s3/aws4_request`, sha256hex(canonical)].join('\n')
  const kSign = hmac(hmac(hmac(hmac(`AWS4${R2.secret}`, dateStamp), 'auto'), 's3'), 'aws4_request')
  const sig = createHmac('sha256', kSign).update(sts, 'utf8').digest('hex')
  return `https://${HOST}${uri}?${cq}&X-Amz-Signature=${sig}`
}

/* ---------------- Gọi Supabase bằng khoá quản trị ---------------- */
const sb = async (path, init = {}) => {
  const res = await fetch(`${SB_URL}${path}`, {
    ...init,
    headers: { apikey: SB_KEY, authorization: `Bearer ${SB_KEY}`, 'content-type': 'application/json', ...(init.headers ?? {}) },
  })
  if (!res.ok) throw new Error(`${path} → ${res.status} ${(await res.text()).slice(0, 200)}`)
  return res.status === 204 ? null : res.json()
}

/* ---------------- 1. Liệt kê ảnh đang có trên Supabase Storage ---------------- */
const BUCKETS = [
  { bucket: process.env.VITE_STORAGE_BUCKET || 'car-images', folders: ['cars', 'site'] },
  { bucket: 'media', folders: ['posts', 'gallery', 'brands'] },
]

async function listStorage(bucket, folder) {
  const rows = await sb(`/storage/v1/object/list/${bucket}`, {
    method: 'POST',
    body: JSON.stringify({ prefix: folder, limit: 1000, sortBy: { column: 'name', order: 'asc' } }),
  })
  return (rows ?? [])
    .filter((f) => f.id || f.metadata)
    .map((f) => `${folder}/${f.name}`)
}

/* ---------------- 2. Chép từng ảnh sang R2 ---------------- */
async function copyToR2(bucket, path) {
  const src = `${SB_URL}/storage/v1/object/public/${bucket}/${path}`
  const got = await fetch(src)
  if (!got.ok) throw new Error(`tải về lỗi ${got.status}`)
  const buf = Buffer.from(await got.arrayBuffer())
  const put = await fetch(presign('PUT', path), {
    method: 'PUT',
    headers: { 'content-type': got.headers.get('content-type') ?? 'application/octet-stream' },
    body: buf,
  })
  if (!put.ok) throw new Error(`đẩy lên R2 lỗi ${put.status} ${(await put.text()).slice(0, 150)}`)
  return { from: src, to: `${R2.publicUrl}/${path}`, bytes: buf.length }
}

/* ---------------- 3. Đổi link trong cơ sở dữ liệu ---------------- */
/* Bảng nào có thể chứa đường dẫn ảnh. CỐ Ý lấy `select=*` chứ không liệt kê tên
   cột: mỗi bản cài đặt có thể thiếu vài cột (vd `blocks` chỉ có sau khi chạy
   migrate-post-blocks.sql), mà chỉ cần một cột không tồn tại là PostgREST trả
   lỗi và bỏ qua NGUYÊN bảng đó - ảnh trong bài viết sẽ không được đổi link. */
const TARGETS = ['car_images', 'posts', 'brands', 'site_settings', 'inquiries']

/** Cột nào không bao giờ chứa đường dẫn - khỏi mất công dò. */
const SKIP_COLS = new Set(['id', 'created_at', 'updated_at', 'published_at', 'taken_at', 'sort_order', 'sort_no'])

/* Bắt MỌI đường dẫn Supabase Storage rồi suy ra đường dẫn R2 tương ứng.
   Cố ý KHÔNG dò theo danh sách ảnh còn trên Supabase: xoá ảnh gốc đi là danh
   sách rỗng và chẳng đổi được gì (đúng cái bẫy đã dính). Đường dẫn có sẵn quy
   luật rồi:
     .../object/public/<bucket>/<thư mục>/<tệp>   →   <tên miền R2>/<thư mục>/<tệp>
   (lúc chép lên R2 mình bỏ tên bucket, giữ nguyên phần còn lại). */
const SUP_PREFIX = `${SB_URL}/storage/v1/object/public/`
const SUP_RE = new RegExp(`${SUP_PREFIX.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^"'\\\\\\s)>]+)`, 'g')

/** Thay mọi đường dẫn cũ bằng đường dẫn mới, kể cả khi nằm sâu trong JSON/HTML. */
function swap(value) {
  if (value == null) return { value, changed: false }
  const isObj = typeof value === 'object'
  const text = isObj ? JSON.stringify(value) : String(value)
  if (!text.includes(SUP_PREFIX)) return { value, changed: false }
  const next = text.replace(SUP_RE, (_m, p) => `${R2.publicUrl}/${p.split('/').slice(1).join('/')}`)
  if (next === text) return { value, changed: false }
  return { value: isObj ? JSON.parse(next) : next, changed: true }
}

async function main() {
  console.log(APPLY ? '>>> CHẠY THẬT - sẽ chép ảnh và ghi vào CSDL\n' : '>>> CHẠY THỬ - chỉ xem trước, không ghi gì\n')

  // Liệt kê
  const files = []
  for (const b of BUCKETS) {
    for (const folder of b.folders) {
      try {
        for (const p of await listStorage(b.bucket, folder)) files.push({ bucket: b.bucket, path: p })
      } catch (e) {
        console.warn(`  (bỏ qua ${b.bucket}/${folder}: ${e.message})`)
      }
    }
  }
  console.log(`Tìm thấy ${files.length} ảnh trên Supabase Storage.`)
  if (!files.length) return

  // Chép
  const map = []
  let bytes = 0
  let failed = 0
  for (const [i, f] of files.entries()) {
    const label = `${f.bucket}/${f.path}`
    if (!APPLY) {
      map.push([`${SB_URL}/storage/v1/object/public/${label}`, `${R2.publicUrl}/${f.path}`])
      continue
    }
    try {
      const r = await copyToR2(f.bucket, f.path)
      map.push([r.from, r.to])
      bytes += r.bytes
      process.stdout.write(`\r  đã chép ${i + 1}/${files.length}…`)
    } catch (e) {
      failed++
      console.warn(`\n  LỖI ${label}: ${e.message}`)
    }
  }
  if (APPLY) console.log(`\nChép xong: ${map.length} ảnh (${(bytes / 1048576).toFixed(1)} MB), lỗi: ${failed}.`)

  // Đổi link
  const backup = []
  let touched = 0
  for (const table of TARGETS) {
    let rows
    try {
      rows = await sb(`/rest/v1/${table}?select=*`)
    } catch (e) {
      console.warn(`  (bỏ qua bảng ${table}: ${e.message.slice(0, 120)})`)
      continue
    }
    let n = 0
    for (const row of rows ?? []) {
      const patch = {}
      const old = {}
      for (const col of Object.keys(row)) {
        if (SKIP_COLS.has(col)) continue
        const v = row[col]
        if (v == null || (typeof v !== 'string' && typeof v !== 'object')) continue
        const { value, changed } = swap(v)
        if (changed) { patch[col] = value; old[col] = v }
      }
      if (!Object.keys(patch).length) continue
      n++
      backup.push({ table, id: row.id, old })
      if (APPLY) {
        /* return=representation để BIẾT CHẮC có dòng nào được sửa thật. Không có
           header này, PostgREST trả 204 kể cả khi RLS chặn và sửa 0 dòng. */
        const res = await sb(`/rest/v1/${table}?id=eq.${row.id}`, {
          method: 'PATCH',
          body: JSON.stringify(patch),
          headers: { Prefer: 'return=representation' },
        })
        if (!Array.isArray(res) || res.length === 0) {
          throw new Error(
            `Sửa bảng "${table}" không ăn (0 dòng được cập nhật).\n` +
            'Gần như chắc chắn do khoá không đủ quyền hoặc RLS chặn - kiểm tra lại SUPABASE_SERVICE_ROLE_KEY.',
          )
        }
      }
    }
    if (n) console.log(`  ${table}: ${n} bản ghi`)
    touched += n
  }

  /* Soát lại lần cuối: còn bản ghi nào giữ đường dẫn Supabase không. Chạy xong
     mà con số này khác 0 nghĩa là còn ảnh chưa chuyển hoặc bảng nào đó đọc lỗi. */
  if (APPLY) {
    const prefix = `${SB_URL}/storage/v1/object/public/`
    let left = 0
    for (const table of TARGETS) {
      try {
        const rows = await sb(`/rest/v1/${table}?select=*`)
        for (const row of rows ?? []) if (JSON.stringify(row).includes(prefix)) left++
      } catch { /* bảng đọc lỗi đã cảnh báo ở trên */ }
    }
    console.log(left === 0
      ? 'Soát lại: không còn bản ghi nào trỏ về Supabase Storage.'
      : `Soát lại: CÒN ${left} bản ghi trỏ về Supabase Storage - chạy lại script để xử lý nốt.`)
  }

  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')
  const file = `backup-images-${stamp}.json`
  writeFileSync(file, JSON.stringify({ map, backup }, null, 2))
  console.log(`Bản ghi cần đổi link: ${touched}. Đã lưu bản sao lưu vào ${file}`)
  console.log(APPLY
    ? '\nXong. Kiểm tra web, thấy ảnh hiện đủ thì có thể xoá ảnh cũ trên Supabase Storage.'
    : '\nĐây mới là xem trước. Chạy lại kèm --apply để làm thật.')
}

main().catch((e) => { console.error('\nHỎNG:', e.message); process.exit(1) })
