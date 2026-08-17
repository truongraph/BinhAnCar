/* =====================================================================
   TẠO BIỂU TƯỢNG "MASKABLE" CHO ỨNG DỤNG
   ---------------------------------------------------------------------
   Android không dùng nguyên tấm icon: nó CẮT theo khuôn của máy (tròn, vuông bo
   góc, giọt nước…). Icon hiện tại có logo chạm sát mép nên cắt xong là mất góc
   khiên và đuôi xe.

   Google quy định vùng an toàn là hình tròn chiếm 80% chiều rộng - mọi thứ quan
   trọng phải nằm gọn trong đó. Script thu logo về 64% và đặt giữa nền trắng
   (đúng nền sẵn có của logo) nên cắt kiểu nào cũng không phạm vào hình.

   Chạy:  node scripts/make-maskable-icon.mjs
   ===================================================================== */

import { readFileSync, writeFileSync } from 'node:fs'
const { chromium } = await import('file:///C:/Users/Admin/node_modules/playwright/index.mjs')

const SRC = 'public/favicon/android-chrome-512x512.png'
/** Phần bề rộng mà logo được phép chiếm - phải nhỏ hơn vùng an toàn 80%. */
const SCALE = 0.64
const BG = '#ffffff'
const SIZES = [512, 192]

const browser = await chromium.launch()
const page = await browser.newPage()
const b64 = readFileSync(SRC).toString('base64')

for (const size of SIZES) {
  const out = await page.evaluate(async ({ b64, size, SCALE, BG }) => {
    const img = new Image()
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = `data:image/png;base64,${b64}` })
    const c = document.createElement('canvas')
    c.width = c.height = size
    const ctx = c.getContext('2d')
    ctx.fillStyle = BG
    ctx.fillRect(0, 0, size, size)
    const w = size * SCALE
    ctx.drawImage(img, (size - w) / 2, (size - w) / 2, w, w)
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'))
    const bytes = new Uint8Array(await blob.arrayBuffer())
    let s = ''
    for (const x of bytes) s += String.fromCharCode(x)
    return btoa(s)
  }, { b64, size, SCALE, BG })

  const dest = `public/favicon/maskable-${size}.png`
  writeFileSync(dest, Buffer.from(out, 'base64'))
  console.log(`  ${dest} (${size}×${size}, logo chiếm ${Math.round(SCALE * 100)}%)`)
}

await browser.close()
