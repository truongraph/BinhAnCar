// Edge Function: share-car
// Trả về HTML kèm thẻ Open Graph (ảnh + tiêu đề + mô tả) cho link chia sẻ 1 xe,
// để Facebook/Zalo/TikTok hiện "frame đẹp"; người dùng thật sẽ được chuyển hướng
// về trang chi tiết xe (?to=...).
//
// Deploy:  supabase functions deploy share-car --no-verify-jwt
// (cần --no-verify-jwt để crawler của Facebook/Zalo truy cập được, không có token.)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.0'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!

const esc = (s: string) =>
  (s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

Deno.serve(async (req) => {
  const url = new URL(req.url)
  const id = url.searchParams.get('id') ?? ''
  const to = url.searchParams.get('to') ?? ''

  let title = 'Bình An Car'
  let desc = 'Cho thuê xe tự lái đa dạng dòng xe, thủ tục nhanh gọn, giao xe tận nơi.'
  let image = ''
  let target = to || SUPABASE_URL

  if (id) {
    try {
      const sb = createClient(SUPABASE_URL, ANON_KEY)
      const { data } = await sb
        .from('cars')
        .select('name, year, daily_price, brand:brands(name), model:car_models(name), images:car_images(url, is_cover)')
        .eq('id', id)
        .maybeSingle()
      if (data) {
        const name = [data.brand?.name, data.model?.name, data.name, data.year].filter(Boolean).join(' ')
        if (name) title = `${name} - Bình An Car`
        if (data.daily_price) {
          desc = `Thuê ${name} chỉ từ ${Number(data.daily_price).toLocaleString('vi-VN')}đ/ngày. Đặt xe nhanh, giao tận nơi.`
        }
        const imgs = (data.images ?? []) as { url: string; is_cover: boolean }[]
        image = imgs.find((i) => i.is_cover)?.url || imgs[0]?.url || ''
      }
    } catch {
      // bỏ qua - dùng nội dung mặc định
    }
  }

  const html = `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}" />
<meta property="og:site_name" content="Bình An Car" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(desc)}" />
${image ? `<meta property="og:image" content="${esc(image)}" />` : ''}
<meta property="og:url" content="${esc(target)}" />
<meta property="og:type" content="website" />
<meta name="twitter:card" content="${image ? 'summary_large_image' : 'summary'}" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:description" content="${esc(desc)}" />
${image ? `<meta name="twitter:image" content="${esc(image)}" />` : ''}
<meta http-equiv="refresh" content="0; url=${esc(target)}" />
<script>location.replace(${JSON.stringify(target)})</script>
</head>
<body style="font-family:system-ui;padding:24px">Đang chuyển đến ${esc(title)}…</body>
</html>`

  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=300',
    },
  })
})
