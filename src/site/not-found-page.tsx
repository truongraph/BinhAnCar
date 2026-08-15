import { Compass, Home, Phone, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import { buttonVariants } from '@/components/ui/button'
import { useSettings } from '@/store/settings'
import { usePageMeta, useNoIndex } from '@/hooks/use-page-meta'
import { cn } from '@/lib/utils'

/** Trang 404 - hiển thị khi truy cập đường dẫn không tồn tại. */
export function NotFoundPage() {
  const s = useSettings((x) => x.settings)
  usePageMeta({ title: `Không tìm thấy trang - ${s.companyName}` })
  useNoIndex() // không cho Google index trang lỗi

  return (
    <div className="container flex flex-col items-center py-20 text-center sm:py-28">
      <div className="bg-primary/10 text-primary grid size-20 place-items-center rounded-2xl">
        <Compass className="size-10" />
      </div>

      <p className="text-primary mt-6 text-6xl font-black sm:text-7xl">404</p>
      <h1 className="mt-2 text-xl font-bold sm:text-2xl">Không tìm thấy trang này</h1>
      <p className="text-muted-foreground mt-2 max-w-md text-sm sm:text-base">
        Đường dẫn có thể đã thay đổi hoặc không còn tồn tại. Bạn thử quay về trang chủ hoặc xem kho xe đang cho thuê nhé.
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link to="/" className={cn(buttonVariants(), 'gap-1.5')}>
          <Home className="size-4" /> Về trang chủ
        </Link>
        <Link to="/search" className={cn(buttonVariants({ variant: 'outline' }), 'gap-1.5')}>
          <Search className="size-4" /> Xem kho xe
        </Link>
        <Link to="/lien-he" className={cn(buttonVariants({ variant: 'outline' }), 'gap-1.5')}>
          <Phone className="size-4" /> Liên hệ tư vấn
        </Link>
      </div>
    </div>
  )
}
