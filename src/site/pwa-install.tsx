import { Download, Loader2, Plus, QrCode, Share } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useSettings } from '@/store/settings'
import { cn } from '@/lib/utils'

type BIPEvent = Event & { prompt: () => void; userChoice: Promise<{ outcome: string }> }

/**
 * Địa chỉ nhúng vào mã QR. `?app=1` để lúc quét xong mở thẳng bước cài đặt.
 *
 * Lấy tên miền chính thức trong cấu hình chứ không lấy tên miền đang mở: mã QR
 * hay được chiếu trên máy tính hoặc in ra giấy, mà lúc đó có thể đang xem bản
 * thử trên …vercel.app - khách quét vào bản thử thì hỏng.
 */
export const INSTALL_URL = () => {
  const base = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, '')
    || (typeof window === 'undefined' ? '' : window.location.origin)
  return `${base}/?app=1`
}

const isIosDevice = () => /iphone|ipad|ipod/i.test(navigator.userAgent || '')
const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true

/* =====================================================================
   MÃ QR
   ---------------------------------------------------------------------
   Vẽ bằng SVG (không phải canvas): nét căng ở mọi cỡ màn hình, in ra giấy
   cũng sắc, và không cần chuyển sang ảnh nền.

   Thư viện tạo mã nạp kiểu "khi cần" - hộp thoại này ít khi mở, không có lý do
   bắt mọi khách vào trang chủ phải tải thêm mã cho nó.
   ===================================================================== */
function QrImage({ text, className }: { text: string; className?: string }) {
  const [cells, setCells] = useState<{ n: number; path: string } | null>(null)

  useEffect(() => {
    let alive = true
    import('qrcode-generator').then(({ default: qrcode }) => {
      if (!alive) return
      // 0 = tự chọn phiên bản vừa đủ; 'M' chịu được ~15% hư hỏng (bẩn, mờ, che một góc).
      const qr = qrcode(0, 'M')
      qr.addData(text)
      qr.make()
      const n = qr.getModuleCount()
      let path = ''
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          if (qr.isDark(r, c)) path += `M${c} ${r}h1v1h-1z`
        }
      }
      setCells({ n, path })
    }).catch(() => { /* không tạo được mã thì thôi, vẫn còn nút cài trực tiếp */ })
    return () => { alive = false }
  }, [text])

  if (!cells) {
    return (
      <div className={cn('bg-secondary text-muted-foreground grid aspect-square place-items-center rounded-xl', className)}>
        <Loader2 className="size-5 animate-spin" />
      </div>
    )
  }

  return (
    <svg
      viewBox={`-2 -2 ${cells.n + 4} ${cells.n + 4}`}
      className={cn('h-auto w-full rounded-xl bg-white', className)}
      role="img"
      aria-label="Mã QR cài ứng dụng Bình An Car"
      shapeRendering="crispEdges"
    >
      {/* Viền trắng quanh mã (vùng lặng) - thiếu nó là máy quét hay đọc trượt. */}
      <rect x={-2} y={-2} width={cells.n + 4} height={cells.n + 4} fill="#fff" />
      <path d={cells.path} fill="#011F52" />
    </svg>
  )
}

/* =====================================================================
   BƯỚC CÀI ĐẶT
   ---------------------------------------------------------------------
   Android/máy tính: trình duyệt cho gọi hộp thoại cài sẵn có → một chạm là xong.
   iPhone/iPad: Safari KHÔNG cho website tự cài, bắt buộc người dùng bấm
   Chia sẻ → Thêm vào MH chính. Không có cách nào bỏ qua hai bước này.
   ===================================================================== */
function InstallAction({ deferred, onDone }: { deferred: BIPEvent | null; onDone?: () => void }) {
  const [ios] = useState(isIosDevice)

  if (!ios && deferred) {
    return (
      <button
        type="button"
        onClick={async () => {
          deferred.prompt()
          await deferred.userChoice
          onDone?.()
        }}
        className="bg-primary inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white transition hover:brightness-110"
      >
        <Download className="size-4" /> Cài đặt ngay trên máy này
      </button>
    )
  }

  if (ios) {
    return (
      <ol className="space-y-3 text-sm">
        <li className="flex items-start gap-3">
          <span className="bg-primary/10 text-primary grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold">1</span>
          <span className="pt-0.5">Bấm nút <b>Chia sẻ</b> <Share className="mx-0.5 inline size-4 -translate-y-0.5" /> ở thanh công cụ Safari.</span>
        </li>
        <li className="flex items-start gap-3">
          <span className="bg-primary/10 text-primary grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold">2</span>
          <span className="pt-0.5">Chọn <b>“Thêm vào MH chính”</b> <Plus className="mx-0.5 inline size-4 -translate-y-0.5" /> rồi bấm <b>Thêm</b>.</span>
        </li>
      </ol>
    )
  }

  /* Trình duyệt chưa sẵn sàng cho cài (Firefox, Safari máy tính, hoặc Chrome
     chưa đủ điều kiện) - nói thẳng thay vì để nút bấm không ăn. */
  return (
    <p className="text-muted-foreground text-sm leading-relaxed">
      Trình duyệt này chưa hỗ trợ cài trực tiếp. Hãy quét mã QR bằng điện thoại,
      hoặc mở website bằng <b>Chrome</b> / <b>Safari</b> trên máy để cài.
    </p>
  )
}

/* =====================================================================
   HỘP THOẠI CÀI ỨNG DỤNG
   ===================================================================== */
function InstallDialog({
  open,
  onOpenChange,
  deferred,
  showQr,
  qrOnly,
}: {
  open: boolean
  onOpenChange: (v: boolean) => void
  deferred: BIPEvent | null
  /** Quét bằng máy khác thì cần mã QR; vừa quét xong mà hiện lại mã thì thừa. */
  showQr: boolean
  /** Chỉ đưa mã cho máy khác quét - máy đang dùng cài được rồi, không cần hướng dẫn. */
  qrOnly?: boolean
}) {
  const name = useSettings((x) => x.settings.companyName)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm" allowBackdropClose>
        <DialogHeader className="pr-12">
          <DialogTitle>Cài {name} vào điện thoại</DialogTitle>
          <p className="text-muted-foreground text-xs">
            Mở nhanh như một ứng dụng, không cần vào trình duyệt.
          </p>
        </DialogHeader>
        <DialogBody className="space-y-4">
          {showQr && (
            <>
              <div className="border-border mx-auto w-full max-w-[15rem] rounded-2xl border p-3">
                <QrImage text={INSTALL_URL()} />
              </div>
              <p className="text-muted-foreground text-center text-xs leading-relaxed">
                Mở <b>camera điện thoại</b> và hướng vào mã này. Bấm vào liên kết hiện ra,
                điện thoại sẽ hỏi <b>“Cài đặt {name}?”</b> - bấm Cài đặt là xong.
              </p>
              {!qrOnly && (
                <div className="text-muted-foreground flex items-center gap-3 text-[11px] font-semibold uppercase">
                  <span className="bg-border h-px flex-1" /> hoặc <span className="bg-border h-px flex-1" />
                </div>
              )}
            </>
          )}
          {!qrOnly && <InstallAction deferred={deferred} onDone={() => onOpenChange(false)} />}
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}

/**
 * Nút "Cài ứng dụng".
 *
 * MÁY CÀI ĐƯỢC (Android/máy tính dùng Chrome, Edge): bấm một cái là hiện thẳng
 * hộp thoại "Cài đặt Bình An Car?" của hệ điều hành, đồng ý là máy tự cài xong -
 * KHÔNG chen thêm hộp thoại nào của website vào giữa, vì mỗi lớp chen vào là
 * thêm một lần bấm mà chẳng cho biết thêm điều gì.
 *
 * iPhone/iPad: Safari không cho website tự cài, buộc phải hướng dẫn hai bước.
 * Máy không cài được: hiện mã QR để chuyển sang điện thoại.
 *
 * Đã cài rồi (đang chạy dạng ứng dụng) thì ẩn nút đi.
 */
export function PwaInstallButton({ className }: { className?: string }) {
  const [deferred, setDeferred] = useState<BIPEvent | null>(null)
  const [open, setOpen] = useState(false)
  const [qrOpen, setQrOpen] = useState(false)
  const [installed, setInstalled] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (isStandalone()) { setInstalled(true); return }
    const onPrompt = (e: Event) => { e.preventDefault(); setDeferred(e as BIPEvent) }
    const onInstalled = () => { setDeferred(null); setInstalled(true) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (installed) return null

  const canInstallHere = !!deferred

  const onClick = async () => {
    // Cài được ngay tại máy này → gọi thẳng hộp thoại của hệ điều hành.
    if (deferred) {
      setBusy(true)
      try {
        deferred.prompt()
        const { outcome } = await deferred.userChoice
        /* Sự kiện này dùng MỘT LẦN. Người dùng bấm "Không" thì bỏ đi và chuyển
           nút sang dạng hướng dẫn/QR, chứ giữ lại thì lần bấm sau không ăn gì
           mà nhìn như website bị treo. */
        setDeferred(null)
        if (outcome === 'accepted') setInstalled(true)
      } finally {
        setBusy(false)
      }
      return
    }
    setOpen(true)
  }

  return (
    <>
      <div className={cn('flex flex-wrap items-center gap-x-4 gap-y-2', className)}>
        <button
          type="button"
          onClick={onClick}
          disabled={busy}
          className="border-primary/40 text-primary hover:bg-primary/5 inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2.5 text-sm font-semibold transition disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Download className="size-4" />}
          Cài ứng dụng
        </button>

        {/* Chỉ hiện khi máy này cài được ngay - máy không cài được thì bấm nút
            chính đã ra mã QR rồi, để thêm dòng này nữa là thừa. */}
        {canInstallHere && (
          <button
            type="button"
            onClick={() => setQrOpen(true)}
            className="text-muted-foreground hover:text-primary inline-flex items-center gap-1.5 text-xs font-semibold transition"
          >
            <QrCode className="size-3.5" /> Cài trên điện thoại khác
          </button>
        )}
      </div>

      {/* Máy này không cài được → hướng dẫn / mã QR */}
      <InstallDialog open={open} onOpenChange={setOpen} deferred={null} showQr={!isIosDevice()} />
      {/* Bấm "Cài trên điện thoại khác" → chỉ mã QR */}
      <InstallDialog open={qrOpen} onOpenChange={setQrOpen} deferred={null} showQr qrOnly />
    </>
  )
}

/**
 * Mở thẳng bước cài đặt khi vào website bằng đường dẫn `/?app=1` - tức là vừa
 * quét mã QR xong. Người quét không phải đi tìm nút nào nữa: website mở lên là
 * hộp thoại cài hiện sẵn.
 *
 * Vì sao không tự gọi luôn hộp thoại cài của trình duyệt: Chrome chỉ cho gọi
 * ngay sau một thao tác chạm của người dùng, tự gọi lúc trang vừa mở sẽ bị chặn
 * im lặng. Nên ở đây hiện một nút to, chạm một cái là xong.
 */
export function AppInstallOnScan() {
  const { search } = useLocation()
  const [deferred, setDeferred] = useState<BIPEvent | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!new URLSearchParams(search).has('app')) return
    if (isStandalone()) return

    /* Chrome bắn beforeinstallprompt SAU khi trang tải xong. Mở hộp thoại quá
       sớm thì chưa có nút cài, chỉ còn dòng hướng dẫn suông - nên chờ đúng lúc
       sự kiện tới; iPhone không bao giờ bắn sự kiện này nên có mốc 2,5 giây để
       không chờ mãi. */
    const onPrompt = (e: Event) => { e.preventDefault(); setDeferred(e as BIPEvent); setOpen(true) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    const t = window.setTimeout(() => setOpen(true), 2500)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.clearTimeout(t)
    }
  }, [search])

  if (!open) return null
  return <InstallDialog open={open} onOpenChange={setOpen} deferred={deferred} showQr={false} />
}
