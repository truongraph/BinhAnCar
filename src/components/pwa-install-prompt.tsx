import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { Download, Share, SquarePlus, X } from 'lucide-react'
import { cn } from '@/lib/utils'

/** Sự kiện beforeinstallprompt (Chrome/Edge/Android) - chưa có trong type mặc định. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISS_KEY = 'bac.pwa.install.dismissed'

const isStandalone = () =>
  typeof window !== 'undefined' &&
  (window.matchMedia('(display-mode: standalone)').matches ||
    // iOS Safari
    (window.navigator as unknown as { standalone?: boolean }).standalone === true)

const isIos = () =>
  typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent)

/**
 * Banner "Cài đặt ứng dụng" nổi ở góc dưới.
 * - Chrome/Edge/Android: dùng sự kiện beforeinstallprompt → cài trực tiếp.
 * - iOS Safari: không có sự kiện → hiện hướng dẫn "Thêm vào MH chính".
 * Ẩn khi đã cài (standalone) hoặc người dùng đã tắt.
 */
export function PwaInstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null)
  const [visible, setVisible] = useState(false)
  const [iosHelp, setIosHelp] = useState(false)
  const isAdmin = useLocation().pathname.startsWith('/admin')
  const appName = isAdmin ? 'Quản trị Bình An Car' : 'Bình An Car'

  useEffect(() => {
    if (isStandalone()) return
    if (localStorage.getItem(DISMISS_KEY) === '1') return

    const onPrompt = (e: Event) => {
      e.preventDefault()
      setDeferred(e as BeforeInstallPromptEvent)
      setVisible(true)
    }
    window.addEventListener('beforeinstallprompt', onPrompt)

    const onInstalled = () => { setVisible(false); setDeferred(null) }
    window.addEventListener('appinstalled', onInstalled)

    // iOS không phát beforeinstallprompt → hiện gợi ý sau vài giây.
    let iosTimer: number | undefined
    if (isIos()) iosTimer = window.setTimeout(() => setVisible(true), 2500)

    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
      if (iosTimer) clearTimeout(iosTimer)
    }
  }, [])

  const dismiss = () => {
    setVisible(false)
    localStorage.setItem(DISMISS_KEY, '1')
  }

  const install = async () => {
    if (deferred) {
      await deferred.prompt()
      const choice = await deferred.userChoice
      if (choice.outcome === 'accepted') setVisible(false)
      setDeferred(null)
    } else if (isIos()) {
      setIosHelp((v) => !v)
    }
  }

  if (!visible) return null

  return (
    /* Điện thoại có thanh menu dính đáy: nếu neo theo `bottom-3` thì thẻ mời cài
       nằm ĐÈ lên menu đó. Chừa đúng chiều cao thật của thanh (biến --mnav do
       site-layout đo) rồi mới đặt thẻ lên trên. */
    <div
      style={{ bottom: 'calc(var(--mnav, 0px) + 0.75rem)' }}
      className="fixed inset-x-3 z-[60] mx-auto max-w-md sm:inset-x-auto sm:right-4"
    >
      <div className="border-border bg-card rounded-2xl border p-3.5 shadow-xl">
        <div className="flex items-start gap-3">
          <span className="from-primary grid size-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br to-[#0a2c6a] text-white">
            <Download className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-bold">Cài ứng dụng {appName}</div>
            <p className="text-muted-foreground mt-0.5 text-xs leading-snug">
              {isAdmin
                ? 'Mở thẳng trang quản trị từ màn hình chính, dùng như app riêng.'
                : 'Mở nhanh từ màn hình chính, dùng như app, chạy cả khi mạng yếu.'}
            </p>

            {iosHelp && (
              <div className="text-muted-foreground mt-2 space-y-1 rounded-lg bg-secondary p-2.5 text-xs">
                <div className="flex items-center gap-1.5">
                  1. Bấm <Share className="size-3.5" /> (Chia sẻ) ở thanh Safari
                </div>
                <div className="flex items-center gap-1.5">
                  2. Chọn <SquarePlus className="size-3.5" /> “Thêm vào MH chính”
                </div>
              </div>
            )}

            <div className="mt-2.5 flex gap-2">
              <button
                type="button"
                onClick={install}
                className={cn(
                  'bg-primary text-primary-foreground inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold',
                  'hover:opacity-90',
                )}
              >
                <Download className="size-4" /> {isIos() && !deferred ? 'Cách cài' : 'Cài đặt'}
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="text-muted-foreground hover:bg-secondary rounded-lg px-3 py-1.5 text-sm font-medium"
              >
                Để sau
              </button>
            </div>
          </div>
          <button type="button" onClick={dismiss} aria-label="Đóng" className="text-muted-foreground hover:text-foreground -mr-1 -mt-1 p-1">
            <X className="size-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
