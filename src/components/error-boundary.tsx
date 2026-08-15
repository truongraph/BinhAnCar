import { Component, type ErrorInfo, type ReactNode } from 'react'
import { RotateCw } from 'lucide-react'

interface Props {
  children: ReactNode
  /** Fallback tuỳ biến; mặc định dùng màn hình lỗi thân thiện. */
  fallback?: ReactNode
}
interface State {
  hasError: boolean
  error?: Error
}

/**
 * Bắt lỗi render của cây con để không "trắng màn hình" toàn site.
 * Hiện màn hình lỗi thân thiện + nút tải lại. Đặt quanh app và quanh vùng nội dung.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Ghi log ra console để dễ chẩn đoán; có thể nối tới dịch vụ giám sát sau này.
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  render() {
    if (!this.state.hasError) return this.props.children
    if (this.props.fallback) return this.props.fallback

    return (
      <div className="grid min-h-[60vh] place-items-center px-6 py-16">
        <div className="max-w-md text-center">
          <div className="bg-destructive/10 text-destructive mx-auto grid size-14 place-items-center rounded-full text-2xl font-bold">!</div>
          <h1 className="mt-4 text-xl font-bold">Đã xảy ra lỗi hiển thị</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            Rất tiếc, có sự cố khi tải nội dung này. Vui lòng thử tải lại trang.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="bg-primary text-primary-foreground mt-5 inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold hover:opacity-90"
          >
            <RotateCw className="size-4" /> Tải lại trang
          </button>
        </div>
      </div>
    )
  }
}
