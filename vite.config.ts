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
      let carPaths: string[] = []
      try {
        if (url && key) {
          const res = await fetch(`${url}/rest/v1/cars?select=id&status=eq.AVAILABLE&limit=2000`, {
            headers: { apikey: key, authorization: `Bearer ${key}` },
          })
          if (res.ok) {
            const rows = (await res.json()) as { id: string }[]
            carPaths = rows.map((r) => `/cars/${r.id}`)
          }
        }
      } catch (e) {
        console.warn('[sitemap] không lấy được danh sách xe, dùng sitemap tĩnh:', (e as Error).message)
      }
      const urls = [
        ...staticPaths.map((s) => `  <url>\n    <loc>${base}${s.path}</loc>\n    <changefreq>${s.freq}</changefreq>\n    <priority>${s.prio}</priority>\n  </url>`),
        ...carPaths.map((p) => `  <url>\n    <loc>${base}${p}</loc>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`),
      ]
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
      try {
        writeFileSync(path.resolve(__dirname, 'dist/sitemap.xml'), xml)
        console.log(`[sitemap] đã ghi dist/sitemap.xml - ${staticPaths.length} trang + ${carPaths.length} xe`)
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
