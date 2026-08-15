import { Camera, Mail, MapPin, Pencil, Phone, User } from 'lucide-react'
import { useState } from 'react'
import { AddressPicker, emptyAddress, formatAddress, type AddressValue } from '@/components/address-picker'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { useToast } from '@/components/ui/toast'
import { AvatarCropModal } from '@/site/account/avatar-crop-modal'
import { useCustomer } from '@/store/customer'

/** Chỉ giữ chữ số, tối đa 11; nhóm 0909 941 073. */
const onlyDigits = (s: string, max = 11) => s.replace(/\D/g, '').slice(0, max)
const formatPhone = (d: string) => [d.slice(0, 4), d.slice(4, 7), d.slice(7, 11)].filter(Boolean).join(' ')

export function ProfilePage() {
  const { profile, email, saveProfile } = useCustomer()
  const { toast } = useToast()
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [avatarOpen, setAvatarOpen] = useState(false)
  const [savingAvatar, setSavingAvatar] = useState(false)
  const [form, setForm] = useState({ fullName: '', phone: '', email: '' })
  const [addr, setAddr] = useState<AddressValue>(emptyAddress)

  const name = profile?.fullName?.trim() || 'Khách hàng'
  const initial = name.charAt(0).toUpperCase()
  const avatar = profile?.avatarUrl
  const addrText = profile?.address ? formatAddress(profile.address) : ''

  const onSaveAvatar = async (dataUrl: string) => {
    setSavingAvatar(true)
    const r = await saveProfile({ avatarUrl: dataUrl })
    setSavingAvatar(false)
    toast(r.ok ? 'Đã cập nhật ảnh đại diện' : r.msg, r.ok ? 'success' : 'error')
    if (r.ok) setAvatarOpen(false)
  }

  const startEdit = () => {
    setForm({
      fullName: profile?.fullName ?? '',
      phone: profile?.phone ?? '',
      email: profile?.email || email,
    })
    setAddr(profile?.address ?? emptyAddress)
    setEditing(true)
  }

  const onSave = async () => {
    if (!form.fullName.trim()) { toast('Vui lòng nhập họ tên', 'error'); return }
    setBusy(true)
    const r = await saveProfile({ fullName: form.fullName, phone: form.phone, email: form.email, address: addr })
    setBusy(false)
    toast(r.msg, r.ok ? 'success' : 'error')
    if (r.ok) setEditing(false)
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="p-4 sm:p-6">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-bold sm:text-xl">Thông tin tài khoản</h2>
            <Button variant="outline" size="sm" onClick={startEdit} className="gap-1.5">
              <Pencil className="size-4" /> Chỉnh sửa
            </Button>
          </div>

          <div className="grid gap-6 sm:grid-cols-[180px_1fr]">
            {/* Avatar */}
            <div className="flex flex-col items-center text-center">
              <div className="relative">
                <div className="border-border bg-primary/10 text-primary grid size-28 place-items-center overflow-hidden rounded-full border text-4xl font-bold">
                  {avatar ? <img src={avatar} alt="" className="h-full w-full object-cover" /> : initial}
                </div>
                <button
                  type="button"
                  onClick={() => setAvatarOpen(true)}
                  title="Đổi ảnh đại diện"
                  className="border-border text-muted-foreground hover:text-primary absolute bottom-0 right-0 grid size-9 place-items-center rounded-full border bg-white shadow"
                >
                  <Camera className="size-4" />
                </button>
              </div>
              <div className="mt-3 text-lg font-bold">{name}</div>
            </div>

            {/* Thông tin (chỉ đọc) */}
            <div className="space-y-4">
              <InfoLine icon={User} label="Họ tên" value={profile?.fullName || '-'} />
              <InfoLine icon={Phone} label="Số điện thoại" value={profile?.phone || '-'} />
              <InfoLine icon={Mail} label="Email" value={profile?.email || email || '-'} />
              <InfoLine icon={MapPin} label="Địa chỉ" value={addrText || '-'} />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Chỉnh sửa - popup canh giữa (mobile trượt từ đáy) */}
      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Chỉnh sửa thông tin</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <Field label="Họ tên">
              <Input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="Nguyễn Văn A" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Số điện thoại">
                <Input
                  inputMode="numeric"
                  value={formatPhone(onlyDigits(form.phone))}
                  onChange={(e) => setForm({ ...form, phone: onlyDigits(e.target.value) })}
                />
              </Field>
              <Field label="Email">
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </Field>
            </div>
            <div>
              <div className="text-muted-foreground mb-1.5 text-xs font-medium">Địa chỉ</div>
              <AddressPicker value={addr} onChange={setAddr} />
            </div>
          </DialogBody>

          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(false)} disabled={busy}>Huỷ</Button>
            <Button variant="brand" onClick={() => void onSave()} disabled={busy}>
              {busy ? 'Đang lưu…' : 'Lưu thay đổi'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AvatarCropModal
        open={avatarOpen}
        onOpenChange={setAvatarOpen}
        saving={savingAvatar}
        onSave={(dataUrl) => void onSaveAvatar(dataUrl)}
      />
    </div>
  )
}

function InfoLine({ icon: Icon, label, value }: { icon: typeof User; label: string; value: string }) {
  return (
    <div className="border-border/60 flex items-start justify-between gap-3 border-b pb-3 text-sm last:border-0">
      <span className="text-muted-foreground inline-flex shrink-0 items-center gap-2">
        <Icon className="size-4 shrink-0" /> {label}
      </span>
      <span className="min-w-0 break-words text-right font-medium">{value}</span>
    </div>
  )
}
