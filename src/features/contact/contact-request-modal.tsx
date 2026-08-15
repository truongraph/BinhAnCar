import { useEffect, useState } from 'react'
import { Calendar, IdCard, Info, Loader2, MapPin, Phone, ShieldCheck, Truck, UserCheck } from 'lucide-react'
import { AddressPicker, emptyAddress, formatAddress, type AddressValue } from '@/components/address-picker'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useToast } from '@/components/ui/toast'
import { type RangeValue } from '@/components/ui/datetime-range'
import { useCustomer } from '@/store/customer'
import { useSettings } from '@/store/settings'
import { submitInquiry, sendBookingEmailEdge } from '@/lib/backend'
import { formatMoney, discountedPrice } from '@/lib/format'
import { TRANSMISSION_LABELS } from '@/features/cars/constants'
import type { CarDetail } from '@/features/cars/types'
import { zaloLink } from '@/site/zalo'

const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
const p2 = (n: number) => String(n).padStart(2, '0')
function fmtDateTime(d: Date): string {
  return `${p2(d.getHours())}:${p2(d.getMinutes())} ${WD[d.getDay()]}, ${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()}`
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_RE = /^0\d{9,10}$/
/** Nhập SĐT: chỉ số, tối đa 11, nhóm 4-3-3(-4). VD: 0909 941 073 */
const formatPhone = (raw: string): string => {
  const d = raw.replace(/\D/g, '').slice(0, 11)
  return [d.slice(0, 4), d.slice(4, 7), d.slice(7, 11)].filter(Boolean).join(' ')
}
const inputCls = (hasError: boolean) =>
  `w-full rounded-xl border bg-white p-3 text-sm outline-none focus:border-primary ${hasError ? 'border-destructive' : 'border-border'}`

/** Bước "đặt xe" → nhập thông tin liên hệ. Gửi vào bảng inquiries. */
export function ContactRequestModal({
  open,
  onOpenChange,
  car,
  range,
  days,
  subtotal,
  deliveryFee,
  pickupMode,
  total,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  car: CarDetail
  range: RangeValue
  days: number
  subtotal: number
  deliveryFee: number
  pickupMode: 'self' | 'delivery'
  total: number
}) {
  const { toast } = useToast()
  const s = useSettings((x) => x.settings)
  const customer = useCustomer((x) => x.profile)
  const userId = useCustomer((x) => x.userId)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [note, setNote] = useState('')
  const [addr, setAddr] = useState<AddressValue>(emptyAddress)
  const [submitting, setSubmitting] = useState(false)
  const [done, setDone] = useState(false)
  const [autofilled, setAutofilled] = useState(false)
  const [errors, setErrors] = useState<{ name?: string; phone?: string; email?: string }>({})

  // Khách đã đăng nhập → tự điền thông tin từ hồ sơ (chỉ điền ô đang trống).
  useEffect(() => {
    if (!open || !customer) return
    setName((v) => v || customer.fullName)
    setPhone((v) => v || formatPhone(customer.phone))
    setEmail((v) => v || customer.email)
    if (customer.address?.provinceCode) {
      setAddr((v) => (v.provinceCode ? v : customer.address))
    }
    if (customer.fullName || customer.phone) setAutofilled(true)
  }, [open, customer])

  // Đơn giá đã trừ giảm giá để khớp với tạm tính / thành tiền được truyền vào.
  const daily = discountedPrice(car.dailyPrice ?? 0, car.discount, car.discountType) ?? (car.dailyPrice ?? 0)
  const carTitle = [car.brand, car.model, car.version, car.year].filter(Boolean).join(' ')
  const addrText = formatAddress(addr)

  const submit = async () => {
    const rawPhone = phone.replace(/\s+/g, '')
    const next: typeof errors = {}
    if (!name.trim()) next.name = 'Vui lòng nhập họ tên'
    if (!rawPhone) next.phone = 'Vui lòng nhập số điện thoại'
    else if (!PHONE_RE.test(rawPhone)) next.phone = 'Số điện thoại phải có 10 hoặc 11 số'
    if (email.trim() && !EMAIL_RE.test(email.trim())) next.email = 'Email không hợp lệ'
    setErrors(next)
    if (Object.keys(next).length) {
      toast('Vui lòng kiểm tra lại thông tin liên hệ', 'error')
      return
    }
    if (pickupMode === 'delivery' && (!addr.provinceCode || !addr.wardCode)) {
      toast('Vui lòng chọn địa chỉ giao xe (Tỉnh/Thành & Phường/Xã)', 'error')
      return
    }
    setSubmitting(true)
    const { ok } = await submitInquiry({
      name, phone: rawPhone, email, avatar_url: customer?.avatarUrl, user_id: userId, car_id: car.id, message: note.trim() || undefined,
      start_at: range.start.toISOString(), end_at: range.end.toISOString(), pickup: pickupMode,
      delivery_address: pickupMode === 'delivery' ? addrText : null,
    })
    setSubmitting(false)
    if (ok) {
      setDone(true)
      toast('Đã gửi yêu cầu! Chúng tôi sẽ liên hệ sớm.', 'success')
      // Gửi email xác nhận cho khách (nếu có email) + báo quản trị - không chặn luồng.
      void sendBookingEmailEdge({
        name, phone, email: email.trim() || undefined, car: carTitle,
        start_at: fmtDateTime(range.start), end_at: fmtDateTime(range.end),
        pickup: pickupMode, delivery_address: pickupMode === 'delivery' ? addrText : undefined,
        note: note.trim() || undefined, total: `${formatMoney(total)}đ`,
        company: s.companyName,
      })
    } else {
      toast('Gửi thất bại, vui lòng thử lại', 'error')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl" isDirty={!done && Boolean(name || phone)}>
        <DialogHeader>
          <DialogTitle>{done ? 'Đã gửi yêu cầu' : 'Gửi yêu cầu thuê xe'}</DialogTitle>
        </DialogHeader>

        {done ? (
          <DialogBody className="space-y-4 py-8 text-center">
            <div className="mx-auto grid size-14 place-items-center rounded-full bg-brand-green/15 text-brand-green">
              <Phone className="size-7" />
            </div>
            <div>
              <p className="text-lg font-bold">Cảm ơn {name.trim()}!</p>
              <p className="text-muted-foreground mt-1 text-sm">
                Chúng tôi đã nhận thông tin và sẽ liên hệ với bạn qua số <b>{phone}</b> trong thời gian sớm nhất.
              </p>
            </div>
            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)}>
                Đóng
              </Button>
              {s.zalo && (
                <Button asChild className="flex-1">
                  <a href={zaloLink(s.zalo)} target="_blank" rel="noreferrer">Chat Zalo ngay</a>
                </Button>
              )}
            </div>
          </DialogBody>
        ) : (
          <>
            <DialogBody className="space-y-5">
              {/* Thông tin xe */}
              <div className="flex gap-3">
                <div className="bg-muted size-20 shrink-0 overflow-hidden rounded-xl">
                  {car.coverImage && <img src={car.coverImage} alt="" className="h-full w-full object-cover" />}
                </div>
                <div className="min-w-0">
                  <h3 className="font-bold uppercase">{carTitle}</h3>
                  <div className="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                    <span>{TRANSMISSION_LABELS[car.transmission] ?? car.transmission}</span>
                    <span>· {car.seats} chỗ</span>
                  </div>
                  <div className="text-primary mt-1 text-sm font-bold">
                    {formatMoney(daily)} <span className="text-muted-foreground font-normal">/ngày</span>
                  </div>
                </div>
              </div>

              {/* Thời gian thuê */}
              <div>
                <div className="mb-2 font-bold">Thời gian thuê xe</div>
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <div className="text-muted-foreground inline-flex items-center gap-1.5 text-sm">
                      <Calendar className="size-3.5" /> Bắt đầu
                    </div>
                    <div className="mt-1 font-medium">{fmtDateTime(range.start)}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground inline-flex items-center gap-1.5 text-sm">
                      <Calendar className="size-3.5" /> Kết thúc
                    </div>
                    <div className="mt-1 font-medium">{fmtDateTime(range.end)}</div>
                  </div>
                </div>
              </div>

              {/* Hình thức nhận xe */}
              <div>
                <div className="mb-2 font-bold">Hình thức nhận xe</div>
                {pickupMode === 'delivery' ? (
                  <div className="space-y-3">
                    <div className="text-green-600 inline-flex items-center gap-1.5 text-sm font-medium">
                      <Truck className="size-4" /> Giao xe tận nơi (nội thành) · phụ phí 200.000đ
                    </div>
                    <div className="rounded-xl bg-blue-50/60 border border-border p-3">
                      <div className="mb-2 inline-flex items-center gap-1.5 text-sm font-bold text-black">
                        <MapPin className="size-3.5" /> Địa chỉ nhận xe
                      </div>
                      <AddressPicker value={addr} onChange={setAddr} />
                    </div>
                  </div>
                ) : (
                  <div className="text-sm inline-flex items-center gap-1.5">
                    <MapPin className="text-primary size-4" /> Tôi tự đến lấy xe (miễn phí)
                  </div>
                )}
              </div>

              {/* Giấy tờ thuê xe */}
              <div>
                <div className="mb-2 font-bold">Giấy tờ thuê xe</div>
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                  <ul className="space-y-2 text-sm">
                    {s.rentalDocs.filter(Boolean).map((d) => (
                      <li key={d} className="flex items-center gap-2"><IdCard className="text-foreground size-4 shrink-0" /> {d}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Tài sản thế chấp */}
              <div>
                <div className="mb-2 font-bold">Tài sản thế chấp</div>
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">
                  {s.collateralLines.filter(Boolean).length > 0 ? (
                    <ul className="space-y-2">
                      {s.collateralLines.filter(Boolean).map((l, i) => (
                        <li key={i} className="flex gap-2"><ShieldCheck className="text-brand-green mt-0.5 size-4 shrink-0" /><span>{l}</span></li>
                      ))}
                    </ul>
                  ) : (
                    <div className="flex items-start gap-2"><ShieldCheck className="text-brand-green mt-0.5 size-4 shrink-0" /><span>{s.collateralNote}</span></div>
                  )}
                </div>
              </div>

              {/* Thông tin liên hệ */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold">Thông tin liên hệ của bạn</div>
                  {/* {autofilled && (
                    <span className="text-brand-green bg-brand-green/10 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm font-medium">
                      <UserCheck className="size-3.5" /> Đã tự điền từ tài khoản
                    </span>
                  )} */}
                </div>
               <div className="grid grid-cols-2 gap-3">
                 <div>
                   <input
                    value={name}
                    onChange={(e) => { setName(e.target.value); if (errors.name) setErrors((x) => ({ ...x, name: undefined })) }}
                    placeholder="Họ và tên *"
                    aria-invalid={!!errors.name}
                    className={inputCls(!!errors.name)}
                  />
                  {errors.name && <p className="text-destructive mt-1 text-xs">{errors.name}</p>}
                 </div>
                 <div>
                  <input
                    value={phone}
                    onChange={(e) => { setPhone(formatPhone(e.target.value)); if (errors.phone) setErrors((x) => ({ ...x, phone: undefined })) }}
                    inputMode="tel"
                    placeholder="Số điện thoại *"
                    aria-invalid={!!errors.phone}
                    className={inputCls(!!errors.phone)}
                  />
                  {errors.phone && <p className="text-destructive mt-1 text-xs">{errors.phone}</p>}
                 </div>
               </div>
                <div>
                  <input
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); if (errors.email) setErrors((x) => ({ ...x, email: undefined })) }}
                    type="email"
                    placeholder="Email (tuỳ chọn)"
                    aria-invalid={!!errors.email}
                    className={inputCls(!!errors.email)}
                  />
                  {errors.email && <p className="text-destructive mt-1 text-xs">{errors.email}</p>}
                </div>
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={3}
                  placeholder="Ghi chú thêm (nơi nhận xe, yêu cầu…)"
                  className="border-border bg-white focus:border-primary w-full resize-none rounded-xl border p-3 text-sm outline-none"
                />
              </div>

              {/* Bảng tính giá */}
              <div>
                <div className="mb-2 font-bold">Giá tham khảo</div>
                <div className="space-y-2.5 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Đơn giá thuê</span>
                    <span className="font-medium">{formatMoney(daily)} /ngày</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Tổng cộng</span>
                    <span className="font-medium">{formatMoney(subtotal)} x {days} ngày</span>
                  </div>
                  {deliveryFee > 0 && (
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Phí giao xe nội thành</span>
                      <span className="font-medium">{formatMoney(deliveryFee)}</span>
                    </div>
                  )}
                  <div className="border-border flex items-center justify-between border-t pt-2.5">
                    <span className="font-bold">Thành tiền</span>
                    <span className="text-primary text-base font-extrabold">{formatMoney(total)}</span>
                  </div>
                </div>
              </div>

              <div className="bg-red-100/50 text-red-600 text-center rounded-lg px-4 py-3 text-sm">
                <b>Lưu ý:</b> Đây là mức giá tham khảo.<br/> Nhân viên sẽ liên hệ xác nhận xe, thời gian và báo giá chi tiết cho bạn.
              </div>
            </DialogBody>

            <DialogFooter>
              <Button variant="outline" disabled={submitting} onClick={() => onOpenChange(false)}>
                Huỷ
              </Button>
              <Button variant="brand" disabled={submitting} onClick={submit}>
                {submitting ? <Loader2 className="size-4 animate-spin" /> : <MapPin className="size-4" />}
                {submitting ? 'Đang gửi…' : 'Gửi yêu cầu'}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
