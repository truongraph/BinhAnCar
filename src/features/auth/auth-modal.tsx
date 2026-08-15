import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { useToast } from '@/components/ui/toast'
import { useCustomer } from '@/store/customer'

type Mode = 'login' | 'register' | 'forgot'

const TITLES: Record<Mode, { title: string; desc: string }> = {
  login: { title: 'Đăng nhập', desc: 'Đăng nhập để tiếp tục' },
  register: { title: 'Đăng ký', desc: 'Tạo tài khoản để đặt xe nhanh hơn' },
  forgot: { title: 'Quên mật khẩu', desc: 'Nhập email để nhận hướng dẫn đặt lại mật khẩu' },
}

interface AuthModalContextValue {
  openLogin: (redirectTo?: string) => void
  openRegister: (redirectTo?: string) => void
  close: () => void
}

const AuthModalContext = createContext<AuthModalContextValue | null>(null)

/** Modal Đăng nhập / Đăng ký dùng chung toàn site. */
export function AuthModalProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<Mode>('login')
  const [redirectTo, setRedirectTo] = useState<string | null>(null)

  const openLogin = useCallback((to?: string) => {
    setRedirectTo(to ?? null)
    setMode('login')
    setOpen(true)
  }, [])
  const openRegister = useCallback((to?: string) => {
    setRedirectTo(to ?? null)
    setMode('register')
    setOpen(true)
  }, [])
  const close = useCallback(() => setOpen(false), [])

  const handleSuccess = (fallback?: string) => {
    setOpen(false)
    const to = redirectTo ?? fallback
    if (to) navigate(to)
  }

  return (
    <AuthModalContext.Provider value={{ openLogin, openRegister, close }}>
      {children}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader className="text-center">
            <DialogTitle className="text-2xl font-bold">{TITLES[mode].title}</DialogTitle>
            <DialogDescription>{TITLES[mode].desc}</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-4">

          {mode === 'login' && (
            <>
              <LoginForm onSuccess={handleSuccess} onForgot={() => setMode('forgot')} />
              <p className="text-muted-foreground text-center text-sm">
                Bạn chưa có tài khoản?{' '}
                <button type="button" onClick={() => setMode('register')} className="text-primary font-semibold hover:underline">
                  Đăng ký ngay
                </button>
              </p>
            </>
          )}

          {mode === 'register' && (
            <>
              <RegisterForm onSuccess={() => handleSuccess('/account/profile')} />
              <p className="text-muted-foreground text-center text-sm">
                Đã có tài khoản?{' '}
                <button type="button" onClick={() => setMode('login')} className="text-primary font-semibold hover:underline">
                  Đăng nhập
                </button>
              </p>
            </>
          )}

          {mode === 'forgot' && <ForgotForm onBack={() => setMode('login')} />}
          </DialogBody>
        </DialogContent>
      </Dialog>
    </AuthModalContext.Provider>
  )
}

export function useAuthModal(): AuthModalContextValue {
  const ctx = useContext(AuthModalContext)
  if (!ctx) throw new Error('useAuthModal phải nằm trong <AuthModalProvider>')
  return ctx
}

/** Định dạng SĐT khi nhập: chỉ số, tối đa 11, nhóm 4-3-3(-4). VD: 0909 941 073 */
function formatPhone(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 11)
  return [d.slice(0, 4), d.slice(4, 7), d.slice(7, 11)].filter(Boolean).join(' ')
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
/** Hợp lệ: bắt đầu bằng 0, tổng 10 hoặc 11 chữ số (giống chothuexetulai). */
const PHONE_RE = /^0\d{9,10}$/

/* ------------------------------ Đăng nhập ------------------------------ */
function LoginForm({ onSuccess, onForgot }: { onSuccess: () => void; onForgot: () => void }) {
  const { login } = useCustomer()
  const { toast } = useToast()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const next: typeof errors = {}
    if (!email.trim()) next.email = 'Vui lòng nhập email'
    else if (!EMAIL_RE.test(email.trim())) next.email = 'Email không hợp lệ'
    if (!password) next.password = 'Vui lòng nhập mật khẩu'
    setErrors(next)
    if (Object.keys(next).length) return

    setBusy(true)
    const r = await login(email, password)
    setBusy(false)
    if (r.ok) onSuccess()
    else toast(r.msg, 'error')
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Email" htmlFor="l-email" error={errors.email}>
        <Input id="l-email" type="email" autoComplete="email" aria-invalid={!!errors.email} value={email}
          onChange={(e) => { setEmail(e.target.value); if (errors.email) setErrors((x) => ({ ...x, email: undefined })) }} />
      </Field>
      <Field
        label="Mật khẩu"
        htmlFor="l-pass"
        error={errors.password}
        action={
          <button type="button" onClick={onForgot} className="text-primary text-xs font-medium hover:underline">
            Quên mật khẩu?
          </button>
        }
      >
        <PasswordInput id="l-pass" autoComplete="current-password" aria-invalid={!!errors.password} value={password}
          onChange={(e) => { setPassword(e.target.value); if (errors.password) setErrors((x) => ({ ...x, password: undefined })) }} />
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? 'Đang đăng nhập…' : 'Đăng nhập'}
      </Button>
    </form>
  )
}

/* ------------------------------ Đăng ký ------------------------------ */
type RegErrors = { email?: string; phone?: string; password?: string; confirm?: string }

function RegisterForm({ onSuccess }: { onSuccess: () => void }) {
  const { register } = useCustomer()
  const { close } = useAuthModal()
  const { toast } = useToast()
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<RegErrors>({})
  const [busy, setBusy] = useState(false)

  const clearErr = (k: keyof RegErrors) => setErrors((x) => (x[k] ? { ...x, [k]: undefined } : x))

  const validate = (): RegErrors => {
    const rawPhone = phone.replace(/\s+/g, '')
    const e: RegErrors = {}
    if (!EMAIL_RE.test(email.trim())) e.email = 'Email không hợp lệ'
    if (!PHONE_RE.test(rawPhone)) e.phone = 'Số điện thoại phải có 10 hoặc 11 số'
    if (password.length < 8) e.password = 'Mật khẩu tối thiểu 8 ký tự'
    if (confirm && password !== confirm) e.confirm = 'Mật khẩu nhập lại không khớp'
    else if (!confirm) e.confirm = 'Vui lòng nhập lại mật khẩu'
    return e
  }

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const next = validate()
    setErrors(next)
    if (Object.keys(next).length) return

    const rawPhone = phone.replace(/\s+/g, '')
    setBusy(true)
    const r = await register({ fullName: '', phone: rawPhone, email, password })
    setBusy(false)
    if (!r.ok) { toast(r.msg, 'error'); return }
    if (r.needConfirm) {
      // Supabase đang BẬT xác nhận email → chưa có session để tự đăng nhập.
      toast(r.msg, 'success')
      close()
      return
    }
    toast('Tạo tài khoản thành công!', 'success')
    onSuccess()
  }

  // Khớp mật khẩu trực tiếp khi người dùng đã gõ ô nhập lại.
  const confirmMismatch = confirm.length > 0 && confirm !== password

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Email" htmlFor="r-email" error={errors.email}>
        <Input id="r-email" type="email" autoComplete="email" aria-invalid={!!errors.email} value={email}
          onChange={(e) => { setEmail(e.target.value); clearErr('email') }} />
      </Field>
      <Field label="Số điện thoại" htmlFor="r-phone" error={errors.phone}>
        <Input id="r-phone" inputMode="numeric" autoComplete="tel" aria-invalid={!!errors.phone} value={phone}
          onChange={(e) => { setPhone(formatPhone(e.target.value)); clearErr('phone') }} placeholder="0909 941 073" />
      </Field>
      <Field label="Mật khẩu" htmlFor="r-pass" error={errors.password}
        hint={!errors.password ? 'Tối thiểu 8 ký tự' : undefined}>
        <PasswordInput id="r-pass" autoComplete="new-password" aria-invalid={!!errors.password} value={password}
          onChange={(e) => { setPassword(e.target.value); clearErr('password') }} placeholder="Tối thiểu 8 ký tự" />
      </Field>
      <Field label="Nhập lại mật khẩu" htmlFor="r-confirm" error={errors.confirm || (confirmMismatch ? 'Mật khẩu nhập lại không khớp' : undefined)}>
        <PasswordInput id="r-confirm" autoComplete="new-password" aria-invalid={!!errors.confirm || confirmMismatch} value={confirm}
          onChange={(e) => { setConfirm(e.target.value); clearErr('confirm') }} />
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? 'Đang tạo tài khoản…' : 'Đăng ký'}
      </Button>
    </form>
  )
}

/* ------------------------------ Quên mật khẩu ------------------------------ */
function ForgotForm({ onBack }: { onBack: () => void }) {
  const { sendReset } = useCustomer()
  const { toast } = useToast()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) { setError('Vui lòng nhập email'); return }
    if (!EMAIL_RE.test(email.trim())) { setError('Email không hợp lệ'); return }
    setError(undefined)
    setBusy(true)
    const r = await sendReset(email)
    setBusy(false)
    if (r.ok) { setSent(true); toast(r.msg, 'success') }
    else toast(r.msg, 'error')
  }

  if (sent) {
    return (
      <div className="space-y-4 text-center">
        <p className="text-sm">Đã gửi email hướng dẫn đặt lại mật khẩu. Vui lòng kiểm tra hộp thư của bạn.</p>
        <Button variant="outline" className="w-full" onClick={onBack}>Quay lại đăng nhập</Button>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field label="Email" htmlFor="f-email" error={error}>
        <Input id="f-email" type="email" autoComplete="email" aria-invalid={!!error} value={email}
          onChange={(e) => { setEmail(e.target.value); if (error) setError(undefined) }} />
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? 'Đang gửi…' : 'Gửi hướng dẫn'}
      </Button>
      <button type="button" onClick={onBack} className="text-muted-foreground hover:text-foreground w-full text-center text-sm">
        Quay lại đăng nhập
      </button>
    </form>
  )
}
