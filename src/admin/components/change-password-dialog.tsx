import { useEffect, useState } from 'react'
import { Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/store/auth'
import { supabaseAdmin } from '@/lib/supabase'

const MIN_LEN = 8

/** Ô mật khẩu kèm nút hiện/ẩn. */
function PasswordInput({
  id, value, onChange, placeholder, autoFocus,
}: {
  id: string; value: string; onChange: (v: string) => void; placeholder?: string; autoFocus?: boolean
}) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        autoFocus={autoFocus}
        autoComplete="off"
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 pr-10"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        tabIndex={-1}
        aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
        className="text-muted-foreground hover:text-foreground absolute right-2 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded"
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}

/**
 * Đổi mật khẩu quản trị.
 *
 * Supabase cho phép đổi mật khẩu chỉ với phiên đăng nhập hiện tại, nhưng vẫn
 * hỏi mật khẩu cũ và kiểm tra lại: nếu ai đó ngồi vào máy đang mở sẵn admin thì
 * không thể tự đổi mật khẩu để chiếm tài khoản.
 */
export function ChangePasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const email = useAuth((s) => s.email)
  const changePassword = useAuth((s) => s.changePassword)

  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (open) { setCurrent(''); setNext(''); setConfirm(''); setErr(''); setSaving(false) }
  }, [open])

  const dirty = !!(current || next || confirm)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErr('')

    if (next.length < MIN_LEN) return setErr(`Mật khẩu mới cần tối thiểu ${MIN_LEN} ký tự.`)
    if (next !== confirm) return setErr('Xác nhận mật khẩu chưa khớp.')
    if (next === current) return setErr('Mật khẩu mới phải khác mật khẩu hiện tại.')

    setSaving(true)
    try {
      // Xác thực lại mật khẩu hiện tại trước khi cho đổi.
      if (supabaseAdmin) {
        const { error } = await supabaseAdmin.auth.signInWithPassword({ email, password: current })
        if (error) { setErr('Mật khẩu hiện tại không đúng.'); return }
      }
      const res = await changePassword(next)
      if (!res.ok) { setErr(res.msg); return }
      toast.success('Đã đổi mật khẩu. Lần đăng nhập sau hãy dùng mật khẩu mới.')
      onOpenChange(false)
    } catch (e) {
      setErr((e as { message?: string }).message ?? 'Không đổi được mật khẩu.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md" isDirty={dirty}>
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <span className="bg-primary/10 text-primary grid size-8 shrink-0 place-items-center rounded-lg">
                <KeyRound className="size-4" />
              </span>
              Đổi mật khẩu
            </DialogTitle>
          </DialogHeader>

          <DialogBody className="space-y-3.5">
            <p className="text-muted-foreground text-sm">
              Tài khoản <b className="text-foreground">{email}</b>
            </p>

            <Field label="Mật khẩu hiện tại" htmlFor="cur-pass" required>
              <PasswordInput id="cur-pass" value={current} onChange={setCurrent} autoFocus placeholder="Nhập mật khẩu đang dùng" />
            </Field>

            <Field label="Mật khẩu mới" htmlFor="new-pass" required hint={`Tối thiểu ${MIN_LEN} ký tự.`}>
              <PasswordInput id="new-pass" value={next} onChange={setNext} placeholder="Nhập mật khẩu mới" />
            </Field>

            <Field label="Xác nhận mật khẩu mới" htmlFor="cf-pass" required>
              <PasswordInput id="cf-pass" value={confirm} onChange={setConfirm} placeholder="Nhập lại mật khẩu mới" />
            </Field>

            {err && (
              <p className="border-destructive/30 bg-destructive/10 text-destructive rounded-lg border px-3 py-2 text-sm">
                {err}
              </p>
            )}
          </DialogBody>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
              Huỷ
            </Button>
            <Button type="submit" variant="brand" disabled={saving}>
              {saving ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
              {saving ? 'Đang đổi…' : 'Đổi mật khẩu'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
