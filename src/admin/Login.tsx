import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Loader2 } from 'lucide-react'
import { useAuth } from '@/store/auth'
import { useNoIndex } from '@/hooks/use-page-meta'
import { isBackend } from '@/lib/supabase'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'

export function Login() {
  useNoIndex()
  const nav = useNavigate()
  const { login, isAdmin } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [err, setErr] = useState('')
  const [fieldErr, setFieldErr] = useState<{ email?: string; password?: string }>({})
  const [busy, setBusy] = useState(false)

  useEffect(() => { if (isAdmin) nav('/admin', { replace: true }) }, [isAdmin, nav])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const fe: typeof fieldErr = {}
    if (!email.trim()) fe.email = 'Vui lòng nhập email'
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) fe.email = 'Email không hợp lệ'
    if (!password) fe.password = 'Vui lòng nhập mật khẩu'
    setFieldErr(fe)
    if (Object.keys(fe).length) return

    setErr(''); setBusy(true)
    const r = await login(email, password)
    setBusy(false)
    if (r.ok) nav('/admin', { replace: true })
    else setErr(r.msg)
  }

  return (
    // Nền chuyển sắc rất nhạt như trang đăng nhập của quanlysanbong
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-b from-secondary/60 via-background to-secondary/40 px-4 py-10">
      {/* Logo dọc phía trên thẻ */}
      <img src="/logodung.webp" alt="Bình An Car" className="mb-3 h-28 w-auto object-contain" />

      <div className="border-border bg-card w-full max-w-sm rounded-2xl border p-5 shadow-sm sm:p-7">
        <h1 className="text-center text-2xl font-extrabold">Đăng nhập</h1>
        <p className="text-muted-foreground mt-1.5 text-center text-sm">
          Khu vực quản trị website Bình An Car
        </p>

        {!isBackend && (
          <p className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            Chưa cấu hình Supabase - hãy tạo file <code>.env</code> (xem README) rồi tải lại.
          </p>
        )}

        <form onSubmit={submit} className="mt-6 space-y-4" noValidate>
          <Field label="Email" htmlFor="email" error={fieldErr.email}>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder=""
              className="h-10 bg-secondary/40"
              autoFocus
            />
          </Field>

          <Field label="Mật khẩu" htmlFor="password" error={fieldErr.password}>
            <PasswordInput
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder=""
              className="h-10 bg-secondary/40"
            />
          </Field>

          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <Checkbox checked={remember} onCheckedChange={(v) => setRemember(v === true)} />
            Ghi nhớ đăng nhập
          </label>

          {err && (
            <p className="border-destructive/30 bg-destructive/10 text-destructive rounded-lg border px-3 py-2 text-sm">
              {err}
            </p>
          )}

          <Button type="submit" variant="brand" size="lg" className="w-full" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : null}
            Đăng nhập quản trị
          </Button>
        </form>
      </div>

      <p className="text-muted-foreground mt-6 text-xs">
        © {new Date().getFullYear()} Bình An Car. Powered by <a href="https://votruong.xyz/" target="_blank" rel="noopener noreferrer">VTSolution</a>
      </p>
    </div>
  )
}
