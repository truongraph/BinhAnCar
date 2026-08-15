import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'

type ToastVariant = 'default' | 'success' | 'error'
interface ToastItem {
  id: number
  message: string
  variant: ToastVariant
}

interface ToastContextValue {
  toast: (message: string, variant?: ToastVariant) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

const ICONS: Record<ToastVariant, typeof Info> = {
  default: Info,
  success: CheckCircle2,
  error: AlertCircle,
}

const ACCENT: Record<ToastVariant, string> = {
  default: 'text-foreground',
  success: 'text-primary',
  error: 'text-destructive',
}

/** Toast tối giản: context + hàng thẻ fixed góc trên, tự tắt sau 3.5s. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const seq = useRef(0)

  const remove = useCallback((id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const toast = useCallback(
    (message: string, variant: ToastVariant = 'default') => {
      const id = ++seq.current
      setItems((prev) => [...prev, { id, message, variant }])
      setTimeout(() => remove(id), 3500)
    },
    [remove],
  )

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div className="pointer-events-none fixed left-1/2 top-4 z-[100] flex w-[min(92vw,22rem)] -translate-x-1/2 flex-col items-center gap-2">
        {items.map((t) => {
          const Icon = ICONS[t.variant]
          return (
            <div
              key={t.id}
              className="pointer-events-auto flex w-full items-start gap-2.5 rounded-xl border border-border bg-card px-4 py-3 shadow-lg animate-in slide-in-from-top-2 fade-in"
            >
              <Icon className={cn('mt-0.5 size-5 shrink-0', ACCENT[t.variant])} />
              <p className="flex-1 text-sm font-medium">{t.message}</p>
              <button
                type="button"
                onClick={() => remove(t.id)}
                className="text-muted-foreground transition-colors hover:text-foreground"
                aria-label="Đóng"
              >
                <X className="size-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast phải nằm trong <ToastProvider>')
  return ctx
}
