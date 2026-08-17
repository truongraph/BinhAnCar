/* =====================================================================
   XUẤT BẢN WEBP CHO 3 LOGO TRONG /public
   ---------------------------------------------------------------------
   Ba tấm logo là ảnh ĐẦU TIÊN trình duyệt tải (màn hình chờ + thanh menu +
   chân trang). Dạng PNG chúng nặng ~170KB cộng lại, trên 4G mất hơn một giây
   băng thông mà đúng lúc banner cũng đang tải. WebP giữ nguyên nền trong suốt
   nhưng nhẹ hơn khoảng 70%.

   Vẫn GIỮ tệp .png: thẻ chia sẻ Facebook/Zalo và JSON-LD dùng bản PNG cho chắc
   (một số trình đọc thẻ meta cũ không hiểu WebP). Chỉ giao diện web dùng .webp.

   Chạy:  node scripts/logo-to-webp.mjs
   ===================================================================== */

import { readFileSync, writeFileSync, statSync } from 'node:fs'
// Playwright cài ở thư mục chung của máy, không nằm trong dự án này.
const { chromium } = await import('file:///C:/Users/Admin/node_modules/playwright/index.mjs')

/** tệp nguồn → cạnh dài tối đa (px), lấy gấp đôi kích thước hiển thị cho màn retina. */
const TARGETS = [
  { file: 'public/logodung.png', maxDim: 320 },   // màn hình chờ, hiện ~150px
  { file: 'public/logongang.png', maxDim: 640 },  // logo thanh menu
  { file: 'public/whitelogongang.png', maxDim: 640 },
]

const kb = (n) => `${Math.round(n / 1024)}KB`

const browser = await chromium.launch()
const page = await browser.newPage()

for (const t of TARGETS) {
  const before = statSync(t.file).size
  const b64 = readFileSync(t.file).toString('base64')
  const out = await page.evaluate(async ({ b64, maxDim }) => {
    const img = new Image()
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = `data:image/png;base64,${b64}` })
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height))
    const c = document.createElement('canvas')
    c.width = Math.round(img.width * scale)
    c.height = Math.round(img.height * scale)
    // KHÔNG tô nền: logo dán lên cả nền navy lẫn nền trắng nên phải trong suốt.
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height)
    const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.9))
    const buf = new Uint8Array(await blob.arrayBuffer())
    let s = ''
    for (const x of buf) s += String.fromCharCode(x)
    return { data: btoa(s), w: c.width, h: c.height }
  }, { b64, maxDim: t.maxDim })

  const buf = Buffer.from(out.data, 'base64')
  const dest = t.file.replace(/\.png$/, '.webp')
  writeFileSync(dest, buf)
  console.log(`  ${dest}: ${kb(before)} → ${kb(buf.length)}  (${out.w}×${out.h}px, giảm ${Math.round((1 - buf.length / before) * 100)}%)`)
}

await browser.close()
