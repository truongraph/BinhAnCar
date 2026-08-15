import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { cn } from '@/lib/utils'

/**
 * Chặn đóng/tải lại tab khi form còn thay đổi chưa lưu.
 *
 * Chỉ chặn được thao tác cấp trình duyệt (đóng tab, F5, bấm nút Back của
 * trình duyệt). Điều hướng NỘI BỘ trong app do nút "Quay lại" của khung
 * trang tự hỏi lại - react-router bản này không có API chặn điều hướng
 * cho `BrowserRouter` thường.
 */
export function useUnsavedGuard(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [dirty])
}

export interface EditorPageProps {
  /** Nhãn nút quay lại + đích quay về. */
  backTo: string
  backLabel: string
  title: string
  subtitle?: string
  /** Nút hành động bên phải thanh trên (Lưu, Đăng…). */
  actions?: ReactNode
  /** Form đang sửa dở → hỏi lại trước khi rời trang. */
  dirty?: boolean
  /** Khung rộng tối đa của phần thân. Mặc định 4xl. */
  maxWidth?: string
  children: ReactNode
}

/**
 * Khung TRANG soạn thảo toàn màn hình - thay cho modal thêm/sửa.
 * Thanh trên dính mép, canh đúng padding của khung quản trị.
 */
export function EditorPage({
  backTo, backLabel, title, subtitle, actions, dirty = false, maxWidth = 'max-w-[1600px]', children,
}: EditorPageProps) {
  const navigate = useNavigate()
  const [confirmLeave, setConfirmLeave] = useState(false)

  useUnsavedGuard(dirty)

  const goBack = () => {
    if (dirty) { setConfirmLeave(true); return }
    navigate(backTo)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2.5">
      {/* Thanh trên dính mép - bù lại padding của <main> để chạm sát viền */}
      <div className="border-border bg-card/95 supports-[backdrop-filter]:bg-card/80 sticky top-0 z-20 -mx-3 -mt-2 mb-1 flex shrink-0 flex-col gap-2 border-b px-3 py-2.5 backdrop-blur sm:-mx-4 sm:-mt-2.5 sm:flex-row sm:items-center sm:justify-between sm:px-4">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={goBack}
            title={backLabel}
            className="border-border text-muted-foreground hover:bg-accent hover:text-foreground grid size-9 shrink-0 place-items-center rounded-lg border transition-colors"
          >
            <ArrowLeft className="size-4" />
          </button>
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-bold leading-tight sm:text-base">{title}</h1>
            <p className="text-muted-foreground truncate text-xs">
              {dirty ? 'Có thay đổi chưa lưu' : subtitle ?? backLabel}
            </p>
          </div>
        </div>

        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>

      {/*
        Thân trang tự cuộn (thanh trên vì vậy luôn nhìn thấy). Bù âm lề ngang của
        <main> để vùng cuộn chạm mép, thanh cuộn nằm sát cạnh phải màn hình.
      */}
      <div className="-mx-3 min-h-0 flex-1 px-3 sm:-mx-4 sm:px-4 lg:overflow-y-auto">
        <div className={cn('mx-auto w-full pb-12', maxWidth)}>{children}</div>
      </div>

      <ConfirmDialog
        open={confirmLeave}
        onOpenChange={setConfirmLeave}
        title="Rời trang khi chưa lưu?"
        description="Những thay đổi bạn vừa nhập sẽ bị mất."
        confirmText="Rời trang"
        cancelText="Tiếp tục chỉnh sửa"
        onConfirm={() => { setConfirmLeave(false); navigate(backTo) }}
      />
    </div>
  )
}

/** Nút quay lại đặt ở cuối trang dài - đỡ phải cuộn ngược lên đầu. */
export function EditorPageFooter({
  onCancel, children,
}: {
  onCancel: () => void
  children: ReactNode
}) {
  return (
    <div className="border-border mt-6 flex flex-wrap items-center justify-end gap-2 border-t pt-5">
      <Button variant="outline" onClick={onCancel}>Huỷ</Button>
      {children}
    </div>
  )
}
