import {
  Calendar, CalendarClock, Camera, Car as CarIcon, ChevronLeft, ChevronRight, Download, Eye,
  KeyRound, Lock, LockOpen, Mail, MapPin, MoreHorizontal, Pencil, Phone, Search,
  SlidersHorizontal, Trash2, Users, Wallet,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { AddressPicker, formatAddress, type AddressValue } from '@/components/address-picker'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { DatePicker } from '@/components/ui/date-picker'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { PasswordInput } from '@/components/ui/password-input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/common/empty-state'
import { PageHeader, pageNumbers } from '@/components/common/page-header'
import { AvatarCropModal } from '@/site/account/avatar-crop-modal'
import { useCustomers, useUpdateCustomer, useSetCustomerLocked, useDeleteCustomer, useSetCustomerPassword } from '@/features/customers/hooks'
import { fetchCustomerBookings, type CustomerBooking } from '@/lib/backend'
import { INQUIRY_STATUS, statusInfo } from '@/features/inquiries/status'
import { formatMoney, normalizeVN } from '@/lib/format'
import type { Customer } from '@/types'
import { cn } from '@/lib/utils'

const pad = (n: number) => String(n).padStart(2, '0')
const fmtDate = (iso?: string | null) => {
  if (!iso) return '-'
  const d = new Date(iso)
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}
const fmtDateTime = (iso?: string | null) => {
  if (!iso) return '-'
  const d = new Date(iso)
  return `${pad(d.getHours())}:${pad(d.getMinutes())} ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`
}

/** Tab lọc theo tình trạng tài khoản khách. */
const TABS = [
  { k: 'all', label: 'Tất cả' },
  { k: 'active', label: 'Đang hoạt động' },
  { k: 'locked', label: 'Đã khoá' },
  { k: 'delete', label: 'Yêu cầu xoá' },
]

export function Customers() {
  const { data: list = [], isLoading, isError } = useCustomers()
  const [tab, setTab] = useState('all')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [hasInfo, setHasInfo] = useState('all')
  const [quickSearch, setQuickSearch] = useState('')
  const [search, setSearch] = useState('')
  const [viewing, setViewing] = useState<Customer | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())

  const fromMs = fromDate ? new Date(`${fromDate}T00:00:00`).getTime() : null
  const toMs = toDate ? new Date(`${toDate}T23:59:59`).getTime() : null

  const filtered = useMemo(() => {
    const q = normalizeVN(search)
    const quick = quickSearch.trim()
    return list.filter((c) => {
      if (tab === 'active' && (c.locked || c.delete_requested)) return false
      if (tab === 'locked' && !c.locked) return false
      if (tab === 'delete' && !c.delete_requested) return false
      const created = new Date(c.created_at).getTime()
      if (fromMs != null && created < fromMs) return false
      if (toMs != null && created > toMs) return false
      if (hasInfo === 'phone' && !c.phone) return false
      if (hasInfo === 'email' && !c.email) return false
      if (hasInfo === 'address' && !c.province_name) return false
      if (quick && !(c.phone ?? '').includes(quick) && !normalizeVN(c.full_name ?? '').includes(normalizeVN(quick))) return false
      if (q && !normalizeVN([c.full_name, c.phone, c.email].filter(Boolean).join(' ')).includes(q)) return false
      return true
    })
  }, [list, tab, fromMs, toMs, hasInfo, quickSearch, search])

  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  const rows = filtered.slice((page - 1) * pageSize, page * pageSize)

  const allChecked = rows.length > 0 && rows.every((c) => selected.has(c.id))
  const toggleAll = () => setSelected((s) => {
    const n = new Set(s)
    if (allChecked) rows.forEach((c) => n.delete(c.id))
    else rows.forEach((c) => n.add(c.id))
    return n
  })
  const toggleOne = (id: string) => setSelected((s) => {
    const n = new Set(s)
    n.has(id) ? n.delete(id) : n.add(id)
    return n
  })

  const resetFilters = () => {
    setFromDate(''); setToDate(''); setHasInfo('all'); setSearch(''); setQuickSearch(''); setPage(1)
  }

  const exportExcel = async () => {
    const XLSX = await import('xlsx')
    const sheet = filtered.map((c) => ({
      'Họ tên': c.full_name, 'Điện thoại': c.phone, Email: c.email,
      'Địa chỉ': formatAddress({ provinceCode: c.province_code, provinceName: c.province_name, wardCode: c.ward_code, wardName: c.ward_name, detail: c.address_detail }),
      'Ngày đăng ký': fmtDateTime(c.created_at),
      'Tình trạng': c.locked ? 'Đã khoá' : c.delete_requested ? 'Yêu cầu xoá' : 'Đang hoạt động',
    }))
    const ws = XLSX.utils.json_to_sheet(sheet)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Khách hàng')
    XLSX.writeFile(wb, 'khach-hang.xlsx')
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      <PageHeader
        items={[{ label: 'Khách hàng' }, { label: 'Danh sách khách hàng' }]}
        subtitle="Tài khoản khách đã đăng ký trên website."
        actions={
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <div className="relative flex-1 sm:w-56 sm:flex-initial">
              <Search className="text-muted-foreground absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2" />
              <Input
                placeholder="Tìm nhanh tên, SĐT…"
                className="pl-9"
                value={quickSearch}
                onChange={(e) => { setQuickSearch(e.target.value); setPage(1) }}
              />
            </div>
            <Button variant="outline" size="sm" onClick={() => void exportExcel()}><Download className="h-4 w-4" /> Excel</Button>
          </div>
        }
      />

      <Card className="flex min-h-0 flex-1 flex-col">
        <CardContent className="flex min-h-0 flex-1 flex-col p-0">
          {/* Tabs */}
          <div className="border-border flex shrink-0 gap-1 overflow-x-auto border-b px-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {TABS.map((t) => (
              <button
                key={t.k}
                onClick={() => { setTab(t.k); setPage(1) }}
                className={cn(
                  'relative whitespace-nowrap px-3.5 py-2.5 text-sm font-medium transition-colors',
                  tab === t.k ? 'text-primary font-semibold' : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {t.label}
                {tab === t.k && <span className="bg-primary absolute inset-x-3 -bottom-px h-0.5 rounded-full" />}
              </button>
            ))}
          </div>

          {/* Bộ lọc */}
          <div className="border-border flex shrink-0 flex-wrap items-center gap-2 border-b p-3">
            <div className="flex w-full items-center gap-1 sm:w-auto">
              <div className="flex-1 sm:w-36"><DatePicker value={fromDate} onChange={(v) => { setFromDate(v); setPage(1) }} placeholder="Từ ngày" /></div>
              <ChevronRight className="text-muted-foreground h-4 w-4 shrink-0" />
              <div className="flex-1 sm:w-36"><DatePicker value={toDate} onChange={(v) => { setToDate(v); setPage(1) }} minDate={fromDate || undefined} placeholder="Đến ngày" /></div>
            </div>
            <Select value={hasInfo} onValueChange={(v) => { setHasInfo(v); setPage(1) }}>
              <SelectTrigger className="w-full sm:w-52"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả thông tin</SelectItem>
                <SelectItem value="phone">Có số điện thoại</SelectItem>
                <SelectItem value="email">Có email</SelectItem>
                <SelectItem value="address">Có địa chỉ</SelectItem>
              </SelectContent>
            </Select>
            <div className="relative w-full sm:min-w-[200px] sm:flex-1">
              <Search className="text-muted-foreground absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
              <Input placeholder="Tìm theo tên, SĐT, email…" className="pl-9" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1) }} />
            </div>
            <Button variant="outline" className="w-full sm:w-auto" onClick={resetFilters}>
              <SlidersHorizontal className="h-4 w-4" /> Xoá lọc
            </Button>
          </div>

          {/* Bảng */}
          {isLoading ? (
            <div className="flex-1 space-y-2 p-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
          ) : isError ? (
            <EmptyState
              full
              title="Không tải được danh sách"
              description="Hãy chắc chắn đã chạy supabase/migrate-profiles.sql trong SQL Editor."
            />
          ) : rows.length === 0 ? (
            <EmptyState full icon={Users} title="Không có khách hàng nào" description="Chưa có tài khoản nào khớp bộ lọc hiện tại." />
          ) : (
            <>
              {selected.size > 0 && (
                <div className="border-border bg-primary/5 flex shrink-0 items-center gap-3 border-b px-3 py-2 text-sm">
                  <span className="text-primary font-medium">Đã chọn {selected.size} khách</span>
                  <button onClick={() => setSelected(new Set())} className="text-muted-foreground hover:underline">Bỏ chọn</button>
                </div>
              )}

              <div className="min-h-0 flex-1 overflow-auto">
                <table className="w-full min-w-[900px] text-sm">
                  <thead className="border-border text-muted-foreground sticky top-0 z-10 border-b bg-slate-50 text-left text-xs uppercase shadow-[0_1px_0_0_hsl(var(--border))] [&_th]:bg-slate-50 dark:[&_th]:bg-secondary">
                    <tr>
                      <th className="w-10 p-3"><Checkbox checked={allChecked} onCheckedChange={toggleAll} aria-label="Chọn tất cả" /></th>
                      {['Khách hàng', 'Điện thoại', 'Email', 'Địa chỉ', 'Ngày đăng ký', 'Tình trạng', 'Thao tác'].map((h) => (
                        <th key={h} className="p-3 font-medium">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-border divide-y">
                    {rows.map((c) => {
                      const name = c.full_name || 'Chưa đặt tên'
                      const checked = selected.has(c.id)
                      const addrText = formatAddress({
                        provinceCode: c.province_code, provinceName: c.province_name,
                        wardCode: c.ward_code, wardName: c.ward_name, detail: c.address_detail,
                      })
                      return (
                        <tr
                          key={c.id}
                          className={cn('hover:bg-accent/40 cursor-pointer', checked && 'bg-primary/5')}
                          onClick={() => setViewing(c)}
                        >
                          <td className="p-3" onClick={(e) => e.stopPropagation()}>
                            <Checkbox checked={checked} onCheckedChange={() => toggleOne(c.id)} aria-label={`Chọn ${name}`} />
                          </td>
                          <td className="p-3">
                            <div className="flex items-center gap-2.5">
                              <span className={cn('grid size-9 shrink-0 place-items-center overflow-hidden rounded-full text-xs font-semibold', c.locked ? 'bg-destructive/10 text-destructive' : 'bg-primary/10 text-primary')}>
                                {c.avatar_url ? <img src={c.avatar_url} alt="" className="h-full w-full object-cover" /> : name.charAt(0).toUpperCase()}
                              </span>
                              <span className="min-w-0">
                                <p className="truncate font-medium">{name}</p>
                                <p className="text-muted-foreground text-xs">{fmtDate(c.created_at)}</p>
                              </span>
                            </div>
                          </td>
                          <td className="p-3">
                            {c.phone
                              ? <a href={`tel:${c.phone}`} onClick={(e) => e.stopPropagation()} className="hover:text-primary">{c.phone}</a>
                              : <span className="text-muted-foreground">-</span>}
                          </td>
                          <td className="p-3">
                            {c.email
                              ? <a href={`mailto:${c.email}`} onClick={(e) => e.stopPropagation()} className="hover:text-primary">{c.email}</a>
                              : <span className="text-muted-foreground">-</span>}
                          </td>
                          <td className="p-3 max-w-[220px]"><p className="text-muted-foreground truncate">{addrText || '-'}</p></td>
                          <td className="p-3 text-muted-foreground">{fmtDate(c.created_at)}</td>
                          <td className="p-3">
                            {c.locked ? (
                              <span className="bg-destructive/10 text-destructive inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium">
                                <span className="bg-destructive h-1.5 w-1.5 rounded-full" /> Đã khoá
                              </span>
                            ) : c.delete_requested ? (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Yêu cầu xoá
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Đang hoạt động
                              </span>
                            )}
                          </td>
                          <td className="p-3" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => setViewing(c)}
                                title="Xem chi tiết"
                                className="border-border text-muted-foreground hover:bg-accent grid h-8 w-8 place-items-center rounded-lg border"
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <button className="border-border text-muted-foreground hover:bg-accent grid h-8 w-8 place-items-center rounded-lg border">
                                    <MoreHorizontal className="h-4 w-4" />
                                  </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-52">
                                  <DropdownMenuItem onClick={() => setViewing(c)}><Eye className="h-4 w-4" /> Xem chi tiết</DropdownMenuItem>
                                  {c.phone && (
                                    <DropdownMenuItem asChild><a href={`tel:${c.phone}`}><Phone className="h-4 w-4" /> Gọi khách</a></DropdownMenuItem>
                                  )}
                                  {c.email && (
                                    <DropdownMenuItem asChild><a href={`mailto:${c.email}`}><Mail className="h-4 w-4" /> Gửi email</a></DropdownMenuItem>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* Phân trang */}
          {!isLoading && total > 0 && (
            <div className="border-border flex shrink-0 flex-col items-center justify-between gap-3 border-t p-3 sm:flex-row">
              <p className="text-muted-foreground text-sm">
                Hiển thị {(page - 1) * pageSize + 1} - {Math.min(page * pageSize, total)} trong {total} kết quả
              </p>
              <div className="flex items-center gap-3">
                <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(Number(v)); setPage(1) }}>
                  <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
                  <SelectContent>{[10, 20, 50].map((n) => <SelectItem key={n} value={String(n)}>{n} / trang</SelectItem>)}</SelectContent>
                </Select>
                <div className="flex items-center gap-1">
                  <Button variant="outline" size="icon" className="h-8 w-8" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  {pageNumbers(page, totalPages).map((n, i) => n === '…'
                    ? <span key={`e${i}`} className="text-muted-foreground px-1">…</span>
                    : (
                      <button
                        key={n}
                        onClick={() => setPage(n)}
                        className={cn(
                          'grid h-8 min-w-8 place-items-center rounded-lg border px-2 text-sm',
                          n === page ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:bg-accent',
                        )}
                      >
                        {n}
                      </button>
                    ))}
                  <Button variant="outline" size="icon" className="h-8 w-8" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Chi tiết khách hàng */}
      <Dialog open={!!viewing} onOpenChange={(o) => !o && setViewing(null)}>
        <DialogContent className="max-w-3xl" allowBackdropClose>
          <DialogHeader>
            <DialogTitle>Chi tiết khách hàng</DialogTitle>
          </DialogHeader>
          <DialogBody>
            {viewing && <CustomerDetailPanel customer={viewing} />}
          </DialogBody>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function InfoRow({ icon: Icon, label, value }: { icon?: typeof Phone; label: string; value: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-muted-foreground text-xs">{label}</div>
      <div className="mt-0.5 flex items-center gap-1.5 font-medium">
        {Icon && <Icon className="text-muted-foreground size-3.5 shrink-0" />}
        {value || '-'}
      </div>
    </div>
  )
}

/** Lịch sử thuê xe của 1 khách hàng. */
function CustomerBookings({ userId }: { userId: string }) {
  const [list, setList] = useState<CustomerBooking[] | null>(null)
  useEffect(() => { let alive = true; fetchCustomerBookings(userId).then((r) => alive && setList(r)).catch(() => alive && setList([])); return () => { alive = false } }, [userId])

  if (list === null) return <div className="mt-4"><Skeleton className="h-24" /></div>
  const activeCount = list.filter((b) => b.status === 'deposit' || b.status === 'renting').length
  const spent = list.filter((b) => b.status === 'done').reduce((s, b) => s + b.total, 0)

  return (
    <div className="border-border bg-card mt-4 rounded-xl border p-5">
      <h4 className="mb-3 flex items-center gap-2 font-bold"><CalendarClock className="text-primary size-4" /> Lịch sử thuê {list.length > 0 && <span className="bg-primary/10 text-primary rounded-full px-2 py-0.5 text-xs font-semibold">{list.length}</span>}</h4>

      {list.length === 0 ? (
        <p className="text-muted-foreground text-sm">Khách chưa có đơn thuê nào.</p>
      ) : (
        <>
          <div className="mb-3 grid grid-cols-3 gap-2 text-sm">
            <div className="bg-secondary/40 rounded-lg p-2.5"><div className="text-lg font-extrabold leading-none">{list.length}</div><div className="text-muted-foreground text-xs">Tổng đơn</div></div>
            <div className="bg-secondary/40 rounded-lg p-2.5"><div className="text-lg font-extrabold leading-none text-emerald-600">{activeCount}</div><div className="text-muted-foreground text-xs">Đang thuê/cọc</div></div>
            <div className="bg-secondary/40 rounded-lg p-2.5"><div className="text-primary flex items-center gap-1 text-lg font-extrabold leading-none"><Wallet className="size-4" />{formatMoney(spent)}</div><div className="text-muted-foreground text-xs">Đã chi (hoàn tất)</div></div>
          </div>
          <ul className="divide-border divide-y">
            {list.map((b) => {
              const st = statusInfo(b.status)
              return (
                <li key={b.id} className="flex items-center gap-3 py-2.5">
                  <span className={cn('size-2 shrink-0 rounded-full', INQUIRY_STATUS[b.status]?.dot ?? 'bg-slate-400')} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <CarIcon className="text-muted-foreground size-3.5 shrink-0" />
                      <span className="truncate text-sm font-semibold">{b.carName || 'Xe (chưa rõ)'}</span>
                    </div>
                    <div className="text-muted-foreground text-xs">{b.startAt ? fmtDate(b.startAt) : '-'} → {b.endAt ? fmtDate(b.endAt) : '-'} · Đặt {fmtDate(b.createdAt)}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    <Badge variant={st.variant}>{st.label}</Badge>
                    {b.total > 0 && <div className="text-brand-green mt-1 text-sm font-bold">{formatMoney(b.total)}</div>}
                  </div>
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}

function CustomerDetailPanel({ customer }: { customer: Customer }) {
  const name = customer.full_name || 'Chưa đặt tên'
  const update = useUpdateCustomer()
  const setLocked = useSetCustomerLocked()
  const del = useDeleteCustomer()
  const setPassword = useSetCustomerPassword()
  const [editOpen, setEditOpen] = useState(false)
  const [avatarOpen, setAvatarOpen] = useState(false)
  const [lockOpen, setLockOpen] = useState(false)
  const [delOpen, setDelOpen] = useState(false)
  const [pwOpen, setPwOpen] = useState(false)
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [form, setForm] = useState({ full_name: '', phone: '', email: '' })
  const [editAvatar, setEditAvatar] = useState('')
  const [addr, setAddr] = useState<AddressValue>({
    provinceCode: '', provinceName: '', wardCode: '', wardName: '', detail: '',
  })

  const addrText = formatAddress({
    provinceCode: customer.province_code, provinceName: customer.province_name,
    wardCode: customer.ward_code, wardName: customer.ward_name, detail: customer.address_detail,
  })

  const startEdit = () => {
    setForm({ full_name: customer.full_name, phone: customer.phone, email: customer.email })
    setEditAvatar(customer.avatar_url ?? '')
    setAddr({
      provinceCode: customer.province_code, provinceName: customer.province_name,
      wardCode: customer.ward_code, wardName: customer.ward_name, detail: customer.address_detail,
    })
    setEditOpen(true)
  }

  const onSave = () => {
    update.mutate(
      {
        id: customer.id,
        patch: {
          full_name: form.full_name, phone: form.phone, email: form.email, avatar_url: editAvatar,
          province_code: addr.provinceCode, province_name: addr.provinceName,
          ward_code: addr.wardCode, ward_name: addr.wardName, address_detail: addr.detail,
        },
      },
      { onSuccess: () => { toast.success('Đã cập nhật thông tin khách hàng'); setEditOpen(false) }, onError: () => toast.error('Cập nhật thất bại') },
    )
  }

  return (
    <div className="bg-muted/20 p-5">
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="bg-primary/10 text-primary grid size-16 shrink-0 place-items-center overflow-hidden rounded-full text-2xl font-bold">
          {customer.avatar_url ? <img src={customer.avatar_url} alt="" className="h-full w-full object-cover" /> : name.charAt(0).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="text-xl font-bold">{name}</h3>
          <div className="text-muted-foreground mt-1 text-sm">Đăng ký lúc {fmtDateTime(customer.created_at)}</div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {customer.phone && (
            <Button asChild variant="outline" size="sm"><a href={`tel:${customer.phone}`}><Phone className="size-4" /> Gọi</a></Button>
          )}
          <Button variant="outline" size="sm" onClick={startEdit}><Pencil className="size-4" /> Sửa</Button>
          <Button variant="outline" size="sm" onClick={() => { setPw(''); setPw2(''); setPwOpen(true) }}><KeyRound className="size-4" /> Đổi mật khẩu</Button>
          {customer.locked ? (
            <Button variant="outline" size="sm" className="text-brand-green" onClick={() => setLockOpen(true)}>
              <LockOpen className="size-4" /> Mở khoá
            </Button>
          ) : (
            <Button variant="outline" size="sm" className="text-amber-600" onClick={() => setLockOpen(true)}>
              <Lock className="size-4" /> Khoá
            </Button>
          )}
          <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => setDelOpen(true)}>
            <Trash2 className="size-4" /> Xoá
          </Button>
        </div>
      </div>

      <div className="border-border bg-card rounded-xl border p-5">
        <div className="grid grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-3">
          <InfoRow icon={Phone} label="Điện thoại" value={customer.phone ? <a href={`tel:${customer.phone}`} className="hover:text-primary">{customer.phone}</a> : '-'} />
          <InfoRow icon={Mail} label="Email" value={customer.email ? <a href={`mailto:${customer.email}`} className="hover:text-primary">{customer.email}</a> : '-'} />
          <InfoRow icon={Calendar} label="Ngày đăng ký" value={fmtDateTime(customer.created_at)} />
          <div className="col-span-2 sm:col-span-3">
            <InfoRow icon={MapPin} label="Địa chỉ" value={addrText || '-'} />
          </div>
        </div>
      </div>

      {/* Lịch sử thuê */}
      <CustomerBookings userId={customer.id} />

      {/* Modal sửa thông tin khách hàng */}
      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Sửa thông tin khách hàng</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-4">
            {/* Avatar */}
            <div className="flex flex-col items-center">
              <div className="relative">
                <div className="border-border bg-primary/10 text-primary grid size-24 place-items-center overflow-hidden rounded-full border text-3xl font-bold">
                  {editAvatar ? <img src={editAvatar} alt="" className="h-full w-full object-cover" /> : (form.full_name || 'K').charAt(0).toUpperCase()}
                </div>
                <button
                  type="button"
                  onClick={() => setAvatarOpen(true)}
                  title="Đổi ảnh đại diện"
                  className="border-border text-muted-foreground hover:text-primary absolute bottom-0 right-0 grid size-8 place-items-center rounded-full border bg-white shadow"
                >
                  <Camera className="size-4" />
                </button>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Họ tên"><Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} /></Field>
              <Field label="Số điện thoại"><Input inputMode="numeric" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
              <Field label="Email" className="sm:col-span-2"><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
            </div>
            <div>
              <div className="text-muted-foreground mb-1.5 text-xs font-medium">Địa chỉ</div>
              <AddressPicker value={addr} onChange={setAddr} />
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditOpen(false)} disabled={update.isPending}>Huỷ</Button>
            <Button onClick={onSave} disabled={update.isPending}>{update.isPending ? 'Đang lưu…' : 'Lưu thay đổi'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AvatarCropModal open={avatarOpen} onOpenChange={setAvatarOpen} onSave={(dataUrl) => { setEditAvatar(dataUrl); setAvatarOpen(false) }} />

      <ConfirmDialog
        open={lockOpen}
        onOpenChange={setLockOpen}
        title={customer.locked ? 'Mở khoá tài khoản?' : 'Khoá tài khoản này?'}
        description={
          customer.locked
            ? <>Mở khoá cho <b>{name}</b> - khách sẽ đăng nhập lại được bình thường.</>
            : <>Khoá tài khoản <b>{name}</b>. Khách sẽ KHÔNG đăng nhập được và nhận thông báo liên hệ quản trị để mở khoá.</>
        }
        confirmText={customer.locked ? 'Mở khoá' : 'Khoá tài khoản'}
        destructive={!customer.locked}
        loading={setLocked.isPending}
        onConfirm={() =>
          setLocked.mutate(
            { id: customer.id, locked: !customer.locked },
            {
              onSuccess: () => { toast.success(customer.locked ? 'Đã mở khoá tài khoản' : 'Đã khoá tài khoản'); setLockOpen(false) },
              onError: () => toast.error('Thao tác thất bại'),
            },
          )
        }
      />

      <ConfirmDialog
        open={delOpen}
        onOpenChange={setDelOpen}
        title="Xoá tài khoản khách hàng?"
        description={<>Xoá vĩnh viễn tài khoản <b>{name}</b>. Khách sẽ không đăng nhập được nữa (báo tài khoản không tồn tại). Hành động này không thể hoàn tác.</>}
        confirmText="Xoá tài khoản"
        destructive
        loading={del.isPending}
        onConfirm={() =>
          del.mutate(customer.id, {
            onSuccess: () => { toast.success('Đã xoá tài khoản khách hàng'); setDelOpen(false) },
            onError: () => toast.error('Xoá thất bại'),
          })
        }
      />

      <Dialog open={pwOpen} onOpenChange={setPwOpen}>
        <DialogContent className="max-w-md" isDirty={Boolean(pw || pw2)}>
          <DialogHeader>
            <DialogTitle>Đổi mật khẩu khách hàng</DialogTitle>
          </DialogHeader>
          <DialogBody className="space-y-4">
            <p className="text-muted-foreground text-sm">
              Đặt lại mật khẩu cho <b>{name}</b>. Khách sẽ dùng mật khẩu mới này để đăng nhập.
            </p>
            <Field label="Mật khẩu mới">
              <PasswordInput value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Tối thiểu 8 ký tự" />
            </Field>
            <Field label="Nhập lại mật khẩu mới">
              <PasswordInput value={pw2} onChange={(e) => setPw2(e.target.value)} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPwOpen(false)} disabled={setPassword.isPending}>Huỷ</Button>
            <Button
              disabled={setPassword.isPending}
              onClick={() => {
                if (pw.length < 8) { toast.error('Mật khẩu tối thiểu 8 ký tự'); return }
                if (pw !== pw2) { toast.error('Mật khẩu nhập lại không khớp'); return }
                setPassword.mutate(
                  { id: customer.id, password: pw },
                  {
                    onSuccess: () => { toast.success('Đã đổi mật khẩu cho khách hàng'); setPwOpen(false) },
                    onError: (e) => toast.error((e as { message?: string }).message ?? 'Đổi mật khẩu thất bại'),
                  },
                )
              }}
            >
              {setPassword.isPending ? 'Đang lưu…' : 'Đổi mật khẩu'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
