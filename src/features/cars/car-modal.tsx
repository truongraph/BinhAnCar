import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ArrowUp, Loader2, Maximize2, X } from 'lucide-react'
import { createContext, lazy, Suspense, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { DETAIL_TABS, scrollToDetailSection } from './components/detail-tabs'
import { cn } from '@/lib/utils'

// Popup chi tiết xe nặng (lịch đặt, gallery, xe tương tự) → tách bundle, chỉ tải khi mở popup.
const CarDetailView = lazy(() =>
  import('./components/car-detail-view').then((m) => ({ default: m.CarDetailView })),
)

interface CarModalContextValue {
  openCar: (id: string) => void
  close: () => void
}

const CarModalContext = createContext<CarModalContextValue | null>(null)

/** Modal xem nhanh chi tiết xe - trượt từ dưới lên, nền mờ trên & 2 bên. */
export function CarModalProvider({ children }: { children: ReactNode }) {
  const [carId, setCarId] = useState<string | null>(null)
  const [showTop, setShowTop] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)
  const openCar = useCallback((id: string) => setCarId(id), [])
  const close = useCallback(() => setCarId(null), [])

  // Bấm 1 xe gợi ý khác → nội dung remount (key) + cuộn về đầu như vừa reload.
  useEffect(() => {
    if (carId) { scrollRef.current?.scrollTo({ top: 0 }); setShowTop(false) }
  }, [carId])

  const [activeTab, setActiveTab] = useState<string>(DETAIL_TABS[0].id)

  /* Tab nào đang sáng: đo thẳng vị trí từng mục mỗi lần cuộn.
     Cách này tự "sửa mình" khi nội dung nạp chậm hoặc mục đổi chiều cao -
     không phụ thuộc thời điểm gắn như IntersectionObserver. */
  const syncTab = useCallback(() => {
    const root = scrollRef.current
    if (!root) return
    const top = root.getBoundingClientRect().top + 96 // trừ thanh tab dính
    let cur = ''
    for (const t of DETAIL_TABS) {
      const el = root.querySelector<HTMLElement>(`#${t.id}`)
      if (el && el.getBoundingClientRect().top <= top) cur = t.id
    }
    // Cuộn chạm đáy: luôn sáng mục cuối cùng có thật.
    if (root.scrollTop + root.clientHeight >= root.scrollHeight - 8) {
      const last = [...DETAIL_TABS].reverse().find((t) => root.querySelector(`#${t.id}`))
      if (last) cur = last.id
    }
    setActiveTab(cur || DETAIL_TABS[0].id)
  }, [])

  // Nội dung nạp chậm (lazy) nên soi lại vài nhịp sau khi mở.
  useEffect(() => {
    if (!carId) return
    const ids = [200, 700, 1500].map((ms) => window.setTimeout(syncTab, ms))
    return () => ids.forEach(window.clearTimeout)
  }, [carId, syncTab])

  const raf = useRef(0)
  const onScroll = () => {
    setShowTop((scrollRef.current?.scrollTop ?? 0) > 400)
    if (raf.current) return
    raf.current = requestAnimationFrame(() => { raf.current = 0; syncTab() })
  }
  const scrollTop = () => scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })

  return (
    <CarModalContext.Provider value={{ openCar, close }}>
      {children}

      <DialogPrimitive.Root open={!!carId} onOpenChange={(o) => !o && close()}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:fade-in-0 data-[state=closed]:fade-out-0" />
          <DialogPrimitive.Content
            className="fixed inset-x-3 bottom-0 top-4 z-50 flex flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl outline-none duration-300 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom sm:inset-x-5"
            aria-describedby={undefined}
          >
            <DialogPrimitive.Title className="sr-only">Chi tiết xe</DialogPrimitive.Title>

            <div ref={scrollRef} onScroll={onScroll} className="flex-1 overflow-y-auto">
              <div className="sticky top-0 z-30 border-b border-border bg-white/85 backdrop-blur">
                <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-5 py-2 sm:px-3">
                  <nav className="no-scrollbar flex flex-1 items-center gap-1 overflow-x-auto">
                    {DETAIL_TABS.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => { setActiveTab(t.id); scrollToDetailSection(t.id) }}
                        aria-current={activeTab === t.id ? 'true' : undefined}
                        className={cn(
                          'shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-bold transition-colors',
                          activeTab === t.id
                            ? 'bg-primary/10 text-primary'
                            : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                        )}
                      >
                        {t.label}
                      </button>
                    ))}
                  </nav>
                  {carId && (
                    <a
                      /* Chỉ có mã xe ở đây; mở ra trang chi tiết sẽ tự đổi địa chỉ thành bản có tên. */
                      href={`/cars/${carId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Mở trang đầy đủ ở tab mới"
                      className="grid size-9 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition hover:bg-secondary"
                    >
                      <Maximize2 className="size-4" />
                    </a>
                  )}
                  <DialogPrimitive.Close
                    className="grid size-9 shrink-0 place-items-center rounded-full border border-border text-muted-foreground transition hover:bg-secondary"
                    aria-label="Đóng"
                  >
                    <X className="size-4" />
                  </DialogPrimitive.Close>
                </div>
              </div>

              {/* pb lớn: chừa chỗ để mục cuối cũng cuộn tới được vạch đọc,
                  nhờ vậy tab nào cũng có lúc sáng lên khi cuộn. */}
              <div className="mx-auto max-w-6xl px-3 pb-28 pt-6">
                {carId && (
                  <Suspense fallback={<div className="grid min-h-[50vh] place-items-center"><Loader2 className="text-muted-foreground size-6 animate-spin" /></div>}>
                    <CarDetailView key={carId} carId={carId} onNavigate={close} hideTabs />
                  </Suspense>
                )}
              </div>
            </div>

            {/* Nút lên đầu trang trong popup */}
            <button
              type="button"
              onClick={scrollTop}
              aria-label="Lên đầu"
              className={cn(
                'absolute bottom-5 right-5 z-40 grid size-11 place-items-center rounded-full border border-border bg-white text-primary shadow-lg transition-all duration-300 hover:bg-primary hover:text-white',
                showTop ? 'translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0',
              )}
            >
              <ArrowUp className="size-5" />
            </button>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </CarModalContext.Provider>
  )
}

export function useCarModal(): CarModalContextValue {
  const ctx = useContext(CarModalContext)
  if (!ctx) throw new Error('useCarModal phải nằm trong <CarModalProvider>')
  return ctx
}
