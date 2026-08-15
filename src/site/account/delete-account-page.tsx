import { useState } from 'react'
import { AlertTriangle, CalendarX, Heart, Trash2, UserX } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useToast } from '@/components/ui/toast'
import { useCustomer } from '@/store/customer'

const CONSEQUENCES = [
  { icon: UserX, text: 'Toàn bộ hồ sơ, ảnh đại diện và thông tin cá nhân sẽ bị xoá vĩnh viễn.' },
  { icon: CalendarX, text: 'Lịch sử đặt xe và các yêu cầu thuê xe sẽ không còn truy cập được.' },
  { icon: Heart, text: 'Danh sách xe yêu thích của bạn sẽ bị xoá.' },
  { icon: AlertTriangle, text: 'Hành động này không thể hoàn tác sau khi quản trị xác nhận xoá.' },
]

export function DeleteAccountPage() {
  const { requestDelete } = useCustomer()
  const { toast } = useToast()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [sent, setSent] = useState(false)

  const onConfirm = async () => {
    setBusy(true)
    const r = await requestDelete()
    setBusy(false)
    setOpen(false)
    toast(r.msg, r.ok ? 'success' : 'error')
    if (r.ok) setSent(true)
  }

  return (
    <div className="space-y-6">
      <Card className="border-destructive/30">
        <CardContent className="p-4 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="bg-destructive/10 text-destructive grid size-11 shrink-0 place-items-center rounded-xl">
              <Trash2 className="size-5" />
            </span>
            <div>
              <h2 className="text-destructive text-lg font-bold sm:text-xl">Xoá tài khoản</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                Trước khi xoá, vui lòng đọc kỹ những điều sẽ xảy ra với tài khoản của bạn.
              </p>
            </div>
          </div>

          <div className="bg-muted/40 mt-5 rounded-xl p-4">
            <div className="text-foreground mb-3 text-sm font-semibold">Khi tài khoản bị xoá:</div>
            <ul className="space-y-3">
              {CONSEQUENCES.map((c) => (
                <li key={c.text} className="flex items-start gap-3 text-sm">
                  <span className="text-destructive/80 mt-0.5 shrink-0"><c.icon className="size-4" /></span>
                  <span className="text-foreground/90 leading-relaxed">{c.text}</span>
                </li>
              ))}
            </ul>
          </div>

          {sent ? (
            <div className="border-brand-green/30 bg-brand-green/5 mt-5 rounded-xl border p-4 text-sm">
              <b className="text-brand-green">Đã gửi yêu cầu xoá tài khoản.</b>
              <p className="text-muted-foreground mt-1">Quản trị viên sẽ liên hệ xác nhận và xử lý trong thời gian sớm nhất.</p>
            </div>
          ) : (
            <div className="mt-5">
              <Button variant="outline" className="text-destructive hover:text-destructive border-destructive/40 hover:bg-destructive/5 gap-2" onClick={() => setOpen(true)}>
                <Trash2 className="size-4" /> Yêu cầu xoá tài khoản
              </Button>
              <p className="text-muted-foreground mt-2 text-xs">Chúng tôi sẽ xác nhận lại với bạn trước khi xoá vĩnh viễn.</p>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Xác nhận yêu cầu xoá tài khoản?"
        description="Chúng tôi sẽ ghi nhận yêu cầu và quản trị viên liên hệ xác nhận trước khi xoá vĩnh viễn. Bạn chắc chắn muốn tiếp tục?"
        confirmText="Gửi yêu cầu xoá"
        destructive
        loading={busy}
        onConfirm={() => void onConfirm()}
      />
    </div>
  )
}
