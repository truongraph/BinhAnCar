import { useState } from 'react'
import { Loader2, UserCog, KeyRound } from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '@/store/auth'
import { Section, Field } from '@/admin/parts'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'

export function Account() {
  const { email, changePassword } = useAuth()
  const [pass, setPass] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pass !== confirm) return toast.error('Mật khẩu nhập lại không khớp.')
    setBusy(true)
    const r = await changePassword(pass)
    setBusy(false)
    if (r.ok) { toast.success(r.msg); setPass(''); setConfirm('') } else toast.error(r.msg)
  }

  return (
    <div className="mx-auto max-w-[1600px] px-4 py-5 md:px-6 md:py-6">
    <div className="mx-auto max-w-lg space-y-5">
      <h1 className="text-2xl font-extrabold">Tài khoản</h1>

      <Section title="Thông tin đăng nhập" icon={UserCog}>
        <Field label="Email"><Input value={email} disabled /></Field>
        <p className="mt-2 text-xs text-muted-foreground">
          Tài khoản admin được tạo trong Supabase → Authentication → Users.
        </p>
      </Section>

      <Section title="Đổi mật khẩu" icon={KeyRound}>
        <form onSubmit={submit} className="space-y-4">
          <Field label="Mật khẩu mới"><Input type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Tối thiểu 6 ký tự" /></Field>
          <Field label="Nhập lại mật khẩu mới"><Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
          <Button type="submit" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />} Đổi mật khẩu</Button>
        </form>
      </Section>
    </div>
    </div>
  )
}
