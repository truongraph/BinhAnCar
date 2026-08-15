import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { PasswordInput } from '@/components/ui/password-input'
import { useToast } from '@/components/ui/toast'
import { useAccountUi } from '@/store/account-ui'
import { useCustomer } from '@/store/customer'

/** Popup đổi mật khẩu - mở từ menu tài khoản (trượt lên trên mobile). */
export function ChangePasswordDialog() {
  const open = useAccountUi((s) => s.changePassOpen)
  const setOpen = useAccountUi((s) => s.setChangePassOpen)
  const { changePassword } = useCustomer()
  const { toast } = useToast()

  const [current, setCurrent] = useState('')
  const [pass, setPass] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)

  // Xoá dữ liệu mỗi khi mở lại.
  useEffect(() => {
    if (open) { setCurrent(''); setPass(''); setConfirm('') }
  }, [open])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!current) { toast('Vui lòng nhập mật khẩu hiện tại', 'error'); return }
    if (pass.length < 8) { toast('Mật khẩu mới cần tối thiểu 8 ký tự', 'error'); return }
    if (pass !== confirm) { toast('Mật khẩu nhập lại không khớp', 'error'); return }
    setBusy(true)
    const r = await changePassword(current, pass)
    setBusy(false)
    toast(r.msg, r.ok ? 'success' : 'error')
    if (r.ok) setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md" isDirty={Boolean(current || pass || confirm)}>
        <DialogHeader>
          <DialogTitle>Đổi mật khẩu</DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col" noValidate>
          <DialogBody className="space-y-4">
          <Field label="Mật khẩu hiện tại" htmlFor="cpd-current">
            <PasswordInput id="cpd-current" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="Nhập mật khẩu đang dùng" />
          </Field>
          <Field label="Mật khẩu mới" htmlFor="cpd-pass">
            <PasswordInput id="cpd-pass" autoComplete="new-password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="Tối thiểu 8 ký tự" />
          </Field>
          <Field label="Nhập lại mật khẩu mới" htmlFor="cpd-confirm">
            <PasswordInput id="cpd-confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={busy}>Huỷ</Button>
            <Button type="submit" variant="brand" disabled={busy}>{busy ? 'Đang lưu…' : 'Cập nhật mật khẩu'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
