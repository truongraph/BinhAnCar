import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

import { writeFileSync } from 'fs'
import path from 'path'

// Cổng chạy local - đổi số ở đây nếu muốn cổng khác.
const PORT = 5173
// Cổng riêng cho `npm run preview`. PHẢI khác 5173: bản preview cài Service Worker
// theo origin (host + port), mà 5173 là port mặc định của mọi dự án Vite →
// dùng chung sẽ khiến SW của web này chiếm luôn các dự án khác.
const PREVIEW_PORT = 4519

/**
 * Tự sinh sitemap.xml lúc build: gồm các trang tĩnh + TẤT CẢ xe đang hiển thị.
 * Lấy danh sách xe qua Supabase REST (anon key). Lỗi/mất mạng → bỏ qua, giữ sitemap tĩnh.
 */
function sitemapPlugin(env: Record<string, string>): Plugin {
  const base = (env.VITE_SITE_URL || 'https://binhancar.vn').replace(/\/$/, '')
  const staticPaths: { path: string; freq: string; prio: string }[] = [
    { path: '/', freq: 'daily', prio: '1.0' },
    { path: '/search', freq: 'daily', prio: '0.9' },
    { path: '/gioi-thieu', freq: 'monthly', prio: '0.7' },
    { path: '/dich-vu', freq: 'weekly', prio: '0.8' },
    { path: '/tin-tuc', freq: 'weekly', prio: '0.8' },
    { path: '/thu-vien-anh', freq: 'monthly', prio: '0.6' },
    { path: '/khach-hang', freq: 'monthly', prio: '0.7' },
    { path: '/lien-he', freq: 'monthly', prio: '0.6' },
    { path: '/chinh-sach-bao-mat', freq: 'yearly', prio: '0.3' },
  ]
  return {
    name: 'gen-sitemap',
    apply: 'build',
    async closeBundle() {
      const url = env.VITE_SUPABASE_URL
      const key = env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY
      const rest = async <T>(q: string): Promise<T[]> => {
        if (!url || !key) return []
        const res = await fetch(`${url}/rest/v1/${q}`, {
          headers: { apikey: key, authorization: `Bearer ${key}` },
        })
        return res.ok ? ((await res.json()) as T[]) : []
      }

      /* Đường dẫn trang xe có TÊN XE ở trước mã (xem src/features/cars/url.ts).
         Ba nơi phải dựng ra chuỗi giống hệt nhau - website, middleware và
         sitemap - nếu lệch thì sitemap khai một địa chỉ mà canonical trỏ chỗ
         khác, Google coi như hai trang trùng nội dung. */
      const slugify = (s: string) =>
        (s ?? '')
          .normalize('NFD')
          .replace(/[̀-ͯ]/g, '')
          .replace(/đ/g, 'd').replace(/Đ/g, 'D')
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '')
          .slice(0, 60)
      const carPath = (c: { id: string; brand?: { name?: string }; model?: { name?: string }; name?: string; year?: number }) => {
        const name = slugify([c.brand?.name, c.model?.name, c.name, c.year].filter(Boolean).join(' '))
        return name ? `/cars/${name}-${c.id}` : `/cars/${c.id}`
      }

      type Entry = { path: string; freq: string; prio: string; lastmod?: string; images?: string[] }
      let dynamic: Entry[] = []
      let facets: Entry[] = []
      try {
        const [cars, posts] = await Promise.all([
          /* Kéo luôn ảnh xe: ảnh nằm trên tên miền khác (img.binhancar.vn) và chỉ
             xuất hiện sau khi mã JS chạy, nên Google rất khó tự tìm ra. Khai báo
             thẳng trong sitemap là cách chắc ăn nhất để ảnh vào chỉ mục - đây
             chính là tấm ảnh nhỏ hiện bên phải kết quả tìm kiếm. */
          rest<{ id: string; name?: string; year?: number; updated_at?: string; brand_id?: string; vehicle_type_id?: string; seats?: number; transmission?: string; fuel?: string; brand?: { name?: string }; model?: { name?: string }; images?: { url: string; is_cover: boolean; sort_no: number }[] }>(
            'cars?select=id,name,year,updated_at,brand_id,vehicle_type_id,seats,transmission,fuel,brand:brands(name),model:car_models(name),images:car_images(url,is_cover,sort_no)&status=eq.AVAILABLE&limit=2000',
          ),
          // Bài viết & dịch vụ trước đây KHÔNG có trong sitemap - Google phải tự
          // mò ra, vào chỉ mục rất chậm. Giờ khai báo đủ, kèm ngày cập nhật.
          rest<{ slug: string; type: string; updated_at?: string; published_at?: string; cover_url?: string }>(
            'posts?select=slug,type,updated_at,published_at,cover_url&published=eq.true&limit=2000',
          ),
        ])
        // Ảnh bìa lên trước, phần còn lại theo thứ tự sắp xếp; tối đa 5 ảnh mỗi xe.
        const carImages = (c: (typeof cars)[number]) =>
          (c.images ?? [])
            .slice()
            .sort((a, b) => (b.is_cover ? 1 : 0) - (a.is_cover ? 1 : 0) || (a.sort_no ?? 0) - (b.sort_no ?? 0))
            .map((i) => i.url)
            .filter(Boolean)
            .slice(0, 5)

        dynamic = [
          ...cars.map((c) => ({ path: carPath(c), freq: 'weekly', prio: '0.8', lastmod: c.updated_at, images: carImages(c) })),
          ...posts
            .filter((p) => p.type === 'news' || p.type === 'service')
            .map((p) => ({
              path: `${p.type === 'news' ? '/tin-tuc' : '/dich-vu'}/${p.slug}`,
              freq: p.type === 'news' ? 'monthly' : 'yearly',
              prio: p.type === 'news' ? '0.7' : '0.8',
              lastmod: p.updated_at ?? p.published_at,
              images: p.cover_url ? [p.cover_url] : [],
            })),
        ]
        /* Trang lọc theo MỘT tiêu chí (hãng xe, loại xe, số chỗ, truyền động,
           nhiên liệu) có tiêu đề & mô tả riêng - xem searchMeta trong
           middleware.ts. Khai báo vào sitemap để Google biết đường vào; chỉ lấy
           tiêu chí đang thật sự có xe. */
        const uniq = (key: keyof (typeof cars)[number], param: string) => {
          const seen = new Set<string>()
          for (const c of cars) {
            const v = c[key]
            if (v !== undefined && v !== null && v !== '') seen.add(String(v))
          }
          return [...seen].map((v) => ({
            path: `/search?${param}=${encodeURIComponent(v)}`,
            freq: 'weekly',
            prio: '0.7',
          }))
        }
        facets = [
          ...uniq('brand_id', 'brandId'),
          ...uniq('vehicle_type_id', 'vehicleTypeId'),
          ...uniq('seats', 'seats'),
          ...uniq('transmission', 'transmission'),
          ...uniq('fuel', 'fuel'),
        ]
      } catch (e) {
        console.warn('[sitemap] không lấy được dữ liệu, dùng sitemap tĩnh:', (e as Error).message)
      }

      const xmlEsc = (s: string) =>
        s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

      const toUrl = (e: Entry) =>
        `  <url>\n    <loc>${xmlEsc(base + e.path)}</loc>\n` +
        (e.lastmod ? `    <lastmod>${String(e.lastmod).slice(0, 10)}</lastmod>\n` : '') +
        `    <changefreq>${e.freq}</changefreq>\n    <priority>${e.prio}</priority>\n` +
        (e.images ?? []).map((u) => `    <image:image>\n      <image:loc>${xmlEsc(u)}</image:loc>\n    </image:image>\n`).join('') +
        `  </url>`

      const all = [...staticPaths, ...facets, ...dynamic]
      const imgCount = all.reduce((n, e) => n + ((e as Entry).images?.length ?? 0), 0)
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${all.map(toUrl).join('\n')}\n</urlset>\n`
      /* robots.txt phải trỏ đúng tên miền ĐANG chạy. File tĩnh trong /public ghi
         cứng binhancar.vn, mà web đang ở vercel.app → Google tải sitemap không
         được. Sinh lại theo VITE_SITE_URL cho khớp. */
      const robots = [
        '# robots.txt - Bình An Car (cho thuê xe tự lái)',
        '# Cho phép mọi công cụ tìm kiếm thu thập trang khách, CHẶN khu vực quản trị.',
        '',
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /account',
        '',
        `Sitemap: ${base}/sitemap.xml`,
        '',
      ].join('\n')
      try {
        writeFileSync(path.resolve(__dirname, 'dist/sitemap.xml'), xml)
        writeFileSync(path.resolve(__dirname, 'dist/robots.txt'), robots)
        const posts = dynamic.length - dynamic.filter((d) => d.path.startsWith('/cars/')).length
        console.log(
          `[sitemap] đã ghi dist/sitemap.xml - ${staticPaths.length} trang + ${dynamic.length - posts} xe` +
          ` + ${posts} bài viết/dịch vụ + ${facets.length} trang lọc + ${imgCount} ảnh`,
        )
      } catch (e) {
        console.warn('[sitemap] không ghi được file:', (e as Error).message)
      }
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [
      react(),
      sitemapPlugin(env),
    ],
    resolve: { alias: { '@': path.resolve(__dirname, './src') } },
    server: { port: PORT },   // npm run dev
    // allowedHosts: cho phép mở qua tunnel ngrok khi test PWA trên điện thoại.
    preview: { port: PREVIEW_PORT, allowedHosts: ['.ngrok-free.dev', '.ngrok-free.app', '.ngrok.io'] },
    build: {
      rollupOptions: {
        output: {
          // Tách thư viện lớn thành chunk riêng → cache lâu dài + bundle chính nhẹ hơn.
          manualChunks: {
            'react-vendor': ['react', 'react-dom', 'react-router-dom'],
            // react-table chỉ dùng trong admin → KHÔNG gộp vào data-vendor (tải ngay ở trang chủ).
            'data-vendor': ['@tanstack/react-query', 'zustand'],
            supabase: ['@supabase/supabase-js'],
          },
        },
      },
    },
  }
})
