import { useState } from 'react'
import { AlertTriangle, CheckCircle2, Copy, Database, ExternalLink, Loader2, Play, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { runDbMigrations } from '@/lib/backend'

// SQL migrate (idempotent) - nạp thẳng nội dung file bằng Vite ?raw.
import profilesSql from '../../../supabase/migrate-profiles.sql?raw'
import inquiriesSql from '../../../supabase/migrate-inquiries.sql?raw'
import inquiryAvatarSql from '../../../supabase/migrate-inquiry-avatar.sql?raw'
import emailSql from '../../../supabase/migrate-email.sql?raw'
import favoritesSql from '../../../supabase/migrate-favorites.sql?raw'
import scheduleSql from '../../../supabase/migrate-schedule.sql?raw'
import adminSql from '../../../supabase/migrate-admin.sql?raw'
import contentSql from '../../../supabase/migrate-content.sql?raw'
import pagesSql from '../../../supabase/migrate-pages.sql?raw'
import postSeoSql from '../../../supabase/migrate-post-seo.sql?raw'
import carPriceNoteSql from '../../../supabase/migrate-car-price-note.sql?raw'
import feedbackSql from '../../../supabase/migrate-feedback.sql?raw'
import colorsSql from '../../../supabase/seed-colors.sql?raw'

// Thứ tự chạy theo phụ thuộc: profiles (is_admin) trước, gán quyền admin cuối.
const MIGRATIONS: { name: string; sql: string; desc: string }[] = [
  { name: 'migrate-profiles.sql', sql: profilesSql, desc: 'Tài khoản khách, quyền admin, địa chỉ, khoá/xoá, đổi mật khẩu' },
  { name: 'migrate-inquiries.sql', sql: inquiriesSql, desc: 'Bảng đặt lịch / liên hệ + RLS' },
  { name: 'migrate-inquiry-avatar.sql', sql: inquiryAvatarSql, desc: 'Avatar + user_id cho đơn (lịch hẹn của khách)' },
  { name: 'migrate-email.sql', sql: emailSql, desc: 'Cấu hình email đặt xe (SMTP)' },
  { name: 'migrate-favorites.sql', sql: favoritesSql, desc: 'Xe yêu thích theo tài khoản' },
  { name: 'migrate-schedule.sql', sql: scheduleSql, desc: 'Lịch xe: car_blocks, tiền cọc, lý do huỷ, hàm car_busy' },
  { name: 'migrate-content.sql', sql: contentSql, desc: 'Bài viết (Dịch vụ / Tin tức), thư viện ảnh, bucket media' },
  { name: 'migrate-pages.sql', sql: pagesSql, desc: 'Trang phụ tự tạo (dùng chung bảng posts)' },
  { name: 'migrate-post-seo.sql', sql: postSeoSql, desc: 'SEO riêng cho từng bài viết / trang' },
  { name: 'migrate-feedback.sql', sql: feedbackSql, desc: 'Đánh giá xe + bình luận bài viết (kèm duyệt)' },
  { name: 'migrate-car-price-note.sql', sql: carPriceNoteSql, desc: 'Ghi chú giá cho xe (VD: 7tr / 100km / 10 tiếng) + giá ngày lễ' },
  { name: 'seed-colors.sql', sql: colorsSql, desc: 'Danh sách màu xe mặc định (22 màu)' },
  { name: 'migrate-admin.sql', sql: adminSql, desc: 'Gán quyền quản trị theo email admin@binhancar.com' },
]

type Result = { name: string; ok: boolean; error?: string }

const projectRef = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.match(/https?:\/\/([^.]+)\./)?.[1]
const sqlEditorUrl = projectRef
  ? `https://supabase.com/dashboard/project/${projectRef}/sql/new`
  : 'https://supabase.com/dashboard'

export function DatabasePage() {
  const [running, setRunning] = useState(false)
  const [runningName, setRunningName] = useState<string | null>(null)
  const [results, setResults] = useState<Result[] | null>(null)
  const [runError, setRunError] = useState<string | null>(null)

  const busy = running || runningName !== null

  /** Chạy một tập migration, gộp kết quả vào danh sách hiện có. */
  const runSubset = async (subset: typeof MIGRATIONS, label: string): Promise<void> => {
    setRunError(null)
    const r = await runDbMigrations(subset.map((m) => ({ name: m.name, sql: m.sql })))
    if (r.error) { setRunError(r.error); toast.error('Đồng bộ thất bại - xem chi tiết trong trang'); return }
    setResults((prev) => {
      const map = new Map((prev ?? []).map((x) => [x.name, x]))
      for (const res of r.results ?? []) map.set(res.name, res)
      return Array.from(map.values())
    })
    const failed = (r.results ?? []).filter((x) => !x.ok).length
    if (failed === 0) toast.success(`${label} thành công`)
    else toast.error(`${failed} file lỗi - xem chi tiết bên dưới`)
  }

  const runAll = async () => {
    setRunning(true)
    setResults(null)
    await runSubset(MIGRATIONS, 'Đồng bộ tất cả')
    setRunning(false)
  }

  const runOne = async (m: (typeof MIGRATIONS)[number]) => {
    setRunningName(m.name)
    await runSubset([m], m.name)
    setRunningName(null)
  }

  const copyAll = async () => {
    const all = MIGRATIONS.map((m) => `-- ==================== ${m.name} ====================\n${m.sql}`).join('\n\n')
    try { await navigator.clipboard.writeText(all); toast.success('Đã sao chép toàn bộ SQL') }
    catch { toast.error('Không sao chép được - hãy copy thủ công') }
  }

  const resultOf = (name: string) => results?.find((x) => x.name === name)

  return (
    <div className="mx-auto max-w-3xl px-4 py-5 md:px-6 md:py-6">
      <div className="mb-1 flex items-center gap-2">
        <Database className="text-primary size-6" />
        <h1 className="text-2xl font-bold">Đồng bộ cơ sở dữ liệu</h1>
      </div>
      <p className="text-muted-foreground mb-5 text-sm">
        Chạy các bản cập nhật CSDL (migrate) lên Supabase. Tất cả đều an toàn khi chạy lại nhiều lần.
      </p>

      {/* Cách 1: tự động */}
      <div className="border-border bg-card rounded-xl border p-5">
        <h2 className="flex items-center gap-2 font-bold"><Play className="text-primary size-4" /> Chạy tự động</h2>
        <p className="text-muted-foreground mt-1 text-sm">
          Cần deploy Edge Function một lần: <code className="bg-secondary rounded px-1.5 py-0.5 text-xs">supabase functions deploy db-migrate --no-verify-jwt</code> (không cần đặt secret).
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button onClick={runAll} disabled={busy} className="gap-2">
            {running ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
            {running ? 'Đang đồng bộ…' : 'Chạy tất cả'}
          </Button>
          <span className="text-muted-foreground self-center text-xs">hoặc chạy từng file bên dưới ↓</span>
        </div>
        {runError && (
          <div className="text-destructive mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm">
            <XCircle className="mt-0.5 size-4 shrink-0" />
            <span>{runError}</span>
          </div>
        )}
      </div>

      {/* Cách 2: thủ công */}
      <div className="border-border bg-card mt-4 rounded-xl border p-5">
        <h2 className="flex items-center gap-2 font-bold"><Copy className="text-primary size-4" /> Cách thủ công (không cần deploy)</h2>
        <p className="text-muted-foreground mt-1 text-sm">Sao chép toàn bộ SQL rồi dán vào SQL Editor của Supabase và bấm Run.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="outline" onClick={copyAll} className="gap-2"><Copy className="size-4" /> Sao chép tất cả SQL</Button>
          <Button asChild variant="outline" className="gap-2">
            <a href={sqlEditorUrl} target="_blank" rel="noreferrer"><ExternalLink className="size-4" /> Mở SQL Editor</a>
          </Button>
        </div>
      </div>

      {/* Danh sách file */}
      <div className="border-border bg-card mt-4 rounded-xl border">
        <div className="border-border border-b px-5 py-3.5">
          <h2 className="font-bold">Các bản migrate ({MIGRATIONS.length})</h2>
        </div>
        <ul className="divide-border divide-y">
          {MIGRATIONS.map((m) => {
            const r = resultOf(m.name)
            return (
              <li key={m.name} className="flex items-start gap-3 px-5 py-3">
                <span className="mt-0.5 shrink-0">
                  {runningName === m.name || (running && !r) ? <Loader2 className="text-muted-foreground size-5 animate-spin" />
                    : r?.ok ? <CheckCircle2 className="size-5 text-emerald-500" />
                    : r && !r.ok ? <XCircle className="text-destructive size-5" />
                    : <Database className="text-muted-foreground/50 size-5" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-semibold">{m.name}</span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button type="button" onClick={() => { void navigator.clipboard.writeText(m.sql).then(() => toast.success(`Đã sao chép ${m.name}`)) }}
                        className="text-muted-foreground hover:text-primary inline-flex items-center gap-1 text-xs font-medium">
                        <Copy className="size-3.5" /> Copy
                      </button>
                      <Button size="sm" variant="outline" onClick={() => runOne(m)} disabled={busy} className="h-7 gap-1 px-2.5 text-xs">
                        {runningName === m.name ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />} Chạy
                      </Button>
                    </div>
                  </div>
                  <p className="text-muted-foreground text-sm">{m.desc}</p>
                  {r?.ok && <p className="mt-1 text-xs text-emerald-600">✓ Đã đồng bộ</p>}
                  {r && !r.ok && <p className="text-destructive mt-1 text-xs">{r.error}</p>}
                </div>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
        <span>Nếu nút “Chạy đồng bộ ngay” báo lỗi gọi hàm, nghĩa là Edge Function <b>db-migrate</b> chưa được deploy - hãy dùng “Cách thủ công” phía trên.</span>
      </div>
    </div>
  )
}
