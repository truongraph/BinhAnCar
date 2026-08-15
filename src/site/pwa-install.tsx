import { Download, Plus, Share } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Dialog, DialogBody, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

type BIPEvent = Event & { prompt: () => void; userChoice: Promise<{ outcome: string }> }

/**
 * Nút "Cài ứng dụng":
 *  - Android/desktop (Chrome/Edge…): dùng sự kiện beforeinstallprompt → cài trực tiếp.
 *  - iPhone/iPad (Safari): không có sự kiện đó → hiện hướng dẫn "Thêm vào Màn hình chính".
 *  - Đã cài (chạy standalone): ẩn nút.
 */
export function PwaInstallButton({ className }: { className?: string }) {
  const [deferred, setDeferred] = useState<BIPEvent | null>(null)
  const [isIOS, setIsIOS] = useState(false)
  const [showIosHelp, setShowIosHelp] = useState(false)

  useEffect(() => {
    const standalone = window.matchMedia?.('(display-mode: standalone)').matches
      || (navigator as any).standalone === true
    if (standalone) return

    const ua = navigator.userAgent || ''
    if (/iphone|ipad|ipod/i.test(ua)) {
      setIsIOS(true) // iOS không bắn beforeinstallprompt → dùng hướng dẫn thủ công
      return
    }

    const onPrompt = (e: Event) => { e.preventDefault(); setDeferred(e as BIPEvent) }
    const onInstalled = () => setDeferred(null)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (!deferred && !isIOS) return null

  const btnCls = cn(
    'border-primary/40 text-primary hover:bg-primary/5 inline-flex items-center gap-2 rounded-xl border bg-white px-4 py-2.5 text-sm font-semibold transition',
    className,
  )

  // Android / máy tính: gọi thẳng hộp thoại cài của trình duyệt.
  if (!isIOS) {
    return (
      <button
        type="button"
        className={btnCls}
        onClick={async () => {
          deferred?.prompt()
          const res = await deferred?.userChoice
          // Đã cài hoặc đã từ chối thì sự kiện dùng một lần này hết hiệu lực.
          if (res) setDeferred(null)
        }}
      >
        <Download className="size-4" /> Cài ứng dụng
      </button>
    )
  }

  // iPhone/iPad → mở hướng dẫn
  return (
    <>
      <button type="button" className={btnCls} onClick={() => setShowIosHelp(true)}>
        <Download className="size-4" /> Cài ứng dụng
      </button>

        <Dialog open={showIosHelp} onOpenChange={setShowIosHelp}>
          <DialogContent className="max-w-sm" allowBackdropClose>
            <DialogHeader className="pr-12">
              <DialogTitle>Thêm vào Màn hình chính</DialogTitle>
              <p className="text-muted-foreground text-xs">Trên iPhone / iPad (Safari)</p>
            </DialogHeader>
            <DialogBody>
              <ol className="space-y-4 text-sm">
              <li className="flex items-start gap-3">
                <span className="bg-primary/10 text-primary grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold">1</span>
                <span className="pt-0.5">Bấm nút <b>Chia sẻ</b> <Share className="mx-0.5 inline size-4 -translate-y-0.5" /> ở thanh công cụ Safari.</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="bg-primary/10 text-primary grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold">2</span>
                <span className="pt-0.5">Kéo xuống và chọn <b>“Thêm vào MH chính”</b> <Plus className="mx-0.5 inline size-4 -translate-y-0.5" /> (Add to Home Screen).</span>
              </li>
              <li className="flex items-start gap-3">
                <span className="bg-primary/10 text-primary grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold">3</span>
                <span className="pt-0.5">Bấm <b>Thêm</b> - biểu tượng ứng dụng sẽ xuất hiện trên màn hình chính.</span>
              </li>
              </ol>
            </DialogBody>
          </DialogContent>
        </Dialog>
    </>
  )
}
