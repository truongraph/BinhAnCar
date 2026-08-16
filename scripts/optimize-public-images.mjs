/* =====================================================================
   NÉN LẠI ẢNH TĨNH TRONG /public
   ---------------------------------------------------------------------
   Mấy tấm này nằm trong mã nguồn nên không đi qua khâu nén lúc tải lên. Đo trên
   4G giả lập thấy /logodung.png nặng 419KB mà chỉ hiện ở kích thước 150px -
   nó là thứ ĐẦU TIÊN trình duyệt phải tải (màn hình chờ), nên kéo lùi luôn thời
   điểm vẽ khung hình đầu.

   Dùng chính Chromium của Playwright để giải mã + vẽ lại + xuất WebP, khỏi cài
   thêm thư viện xử lý ảnh nào.

   Chạy:  node scripts/optimize-public-images.mjs
   ===================================================================== */

import { readFileSync, writeFileSync, statSync } from 'node:fs'
// Playwright cài ở thư mục chung của máy, không nằm trong dự án này.
const { chromium } = await import('file:///C:/Users/Admin/node_modules/playwright/index.mjs')

/** tệp → cạnh dài tối đa (px). Lấy gấp đôi kích thước hiển thị cho màn hình sắc nét. */
const TARGETS = [
  { file: 'public/logodung.png', maxDim: 320 },   // màn hình chờ, hiện ~150px
  { file: 'public/logongang.png', maxDim: 640 },  // logo thanh menu, hiện ~200px
  { file: 'public/whitelogongang.png', maxDim: 640 },
]

const kb = (n) => `${Math.round(n / 1024)}KB`

const browser = await chromium.launch()
const page = await browser.newPage()

for (const t of TARGETS) {
  let before
  try { before = statSync(t.file).size } catch { console.log(`  (bỏ qua ${t.file} - không có tệp)`); continue }

  const b64 = readFileSync(t.file).toString('base64')
  const out = await page.evaluate(async ({ b64, maxDim }) => {
    const img = new Image()
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = `data:image/png;base64,${b64}` })
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * scale)
    c.height = Math.round(img.height * scale)
    // GIỮ nền trong suốt: logo dán lên nền navy lẫn nền trắng nên không tô nền.
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    const blob = await new Promise((r) => c.toBlob(r, 'image/png', 0.9))
    const buf = new Uint8Array(await blob.arrayBuffer())
    let s = ''
    for (const x of buf) s += String.fromCharCode(x)
    return { data: btoa(s), w: c.width, h: c.height }
  }, { b64, maxDim: t.maxDim })

  const buf = Buffer.from(out.data, 'base64')
  if (buf.length >= before) { console.log(`  ${t.file}: đã tối ưu sẵn (${kb(before)}), giữ nguyên`); continue }
  writeFileSync(t.file, buf)
  console.log(`  ${t.file}: ${kb(before)} → ${kb(buf.length)}  (${out.w}×${out.h}px, giảm ${Math.round((1 - buf.length / before) * 100)}%)`)
}

await browser.close()
