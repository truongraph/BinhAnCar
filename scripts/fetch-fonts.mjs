/* =====================================================================
   TẢI PHÔNG CHỮ VỀ MÁY CHỦ CỦA MÌNH
   ---------------------------------------------------------------------
   Trước đây phông lấy thẳng từ fonts.googleapis.com. Thẻ <link rel=stylesheet>
   đó CHẶN việc vẽ trang: trình duyệt phải phân giải tên miền, bắt tay TLS, tải
   CSS rồi mới vẽ được chữ đầu tiên. Đo trên 4G có lần mất tới 7,8 GIÂY chỉ riêng
   bước này - trong khi mọi tệp của mình đã tải xong từ giây thứ 2.

   Script tải sẵn các tệp .woff2 về /public/fonts và sinh ra tệp CSS khai báo
   @font-face trỏ vào đó. Kết quả: bớt hẳn 3 lượt gọi sang tên miền khác.

   Chạy lại khi đổi phông:  node scripts/fetch-fonts.mjs
   ===================================================================== */

import { mkdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'

const CSS_URL = 'https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&display=swap'
const OUT_DIR = 'public/fonts'
const CSS_OUT = 'src/fonts.css'

// UA của trình duyệt hiện đại thì Google mới trả woff2 (nhẹ nhất).
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36'

const css = await (await fetch(CSS_URL, { headers: { 'user-agent': UA } })).text()
mkdirSync(OUT_DIR, { recursive: true })

/* Chỉ giữ bảng chữ thật sự dùng: tiếng Việt + Latin. Bảng chữ Nga/Hy Lạp tuy
   trình duyệt không tải (nhờ unicode-range) nhưng để lại chỉ tổ rác thư mục. */
const KEEP = ['vietnamese', 'latin', 'latin-ext']

const blocks = [...css.matchAll(/\/\*\s*([^*]+?)\s*\*\/\s*@font-face\s*\{([\s\S]*?)\}/g)]
  .filter(([, subset]) => KEEP.includes(subset.trim()))
console.log(`Giữ ${blocks.length} khai báo (${KEEP.join(', ')}).`)

/* Manrope là phông BIẾN THIÊN: Google trả về cùng một tệp cho mọi độ đậm.
   Lưu theo mã băm nội dung nên tệp trùng chỉ ghi một lần, các khai báo còn lại
   dùng chung - tránh chép đi chép lại cùng một tệp 6 lần. */
const seen = new Map()

const out = [
  '/* Phông Manrope tự lưu trên máy chủ - sinh bằng scripts/fetch-fonts.mjs.',
  '   ĐỪNG sửa tay: chạy lại script nếu cần đổi phông hay đổi độ đậm. */',
  '',
]
let total = 0

for (const [, subset, body] of blocks) {
  const url = (body.match(/url\((https:\/\/[^)]+\.woff2)\)/) || [])[1]
  if (!url) continue
  const weight = (body.match(/font-weight:\s*([^;]+);/) || [])[1]?.trim() ?? '400'
  const range = (body.match(/unicode-range:\s*([^;]+);/) || [])[1]?.trim()

  const bin = Buffer.from(await (await fetch(url)).arrayBuffer())
  const hash = createHash('sha1').update(bin).digest('hex').slice(0, 8)
  let name = seen.get(hash)
  if (!name) {
    name = `manrope-${subset.trim().replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-${hash}.woff2`
    writeFileSync(`${OUT_DIR}/${name}`, bin)
    seen.set(hash, name)
    total += bin.length
    console.log(`  ${name}  ${Math.round(bin.length / 1024)}KB`)
  }

  out.push(
    '@font-face {',
    "  font-family: 'Manrope';",
    '  font-style: normal;',
    `  font-weight: ${weight};`,
    // swap: hiện ngay bằng phông hệ thống, có phông thật thì đổi - không để trang trắng chữ.
    '  font-display: swap;',
    `  src: url('/fonts/${name}') format('woff2');`,
    ...(range ? [`  unicode-range: ${range};`] : []),
    '}',
    '',
  )
}

writeFileSync(CSS_OUT, out.join('\n'))
console.log(`\nTổng ${Math.round(total / 1024)}KB · đã ghi ${CSS_OUT}`)
