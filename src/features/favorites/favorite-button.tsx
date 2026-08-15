import { Heart } from 'lucide-react'
import { type MouseEvent } from 'react'
import { useAuthModal } from '@/features/auth/auth-modal'
import { useCustomer } from '@/store/customer'
import { useFavorites } from '@/store/favorites'
import { AUTH_ENABLED } from '@/lib/feature-flags'
import { cn } from '@/lib/utils'

/** Danh sách id xe đã yêu thích của khách đang đăng nhập. */
export function useFavoriteIds(): string[] {
  return useFavorites((s) => s.ids)
}

/**
 * Nút yêu thích - lưu theo tài khoản. Chưa đăng nhập → bắt đăng nhập.
 * light = true: nền trắng, tim màu tối (dùng ở trang chi tiết).
 * mặc định: nền đen mờ, tim trắng (dùng trên thẻ xe).
 */
export function FavoriteButton({ carId, className, light }: { carId: string; className?: string; light?: boolean }) {
  const userId = useCustomer((s) => s.userId)
  const ids = useFavorites((s) => s.ids)
  const toggle = useFavorites((s) => s.toggle)
  const { openLogin } = useAuthModal()
  const favorited = ids.includes(carId)

  // Đăng nhập đang tạm ẩn → tính năng yêu thích (theo tài khoản) cũng ẩn theo.
  if (!AUTH_ENABLED) return null

  const onClick = (e: MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!userId) { openLogin(); return }
    void toggle(carId)
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Yêu thích"
      className={cn(
        'grid size-9 place-items-center rounded-full backdrop-blur transition-colors',
        light
          ? 'border-border border bg-white/90 shadow-sm hover:bg-white'
          : 'bg-[#000]/40 hover:bg-[#000]/70',
        className,
      )}
    >
      <Heart
        className={cn(
          'size-4',
          favorited ? 'fill-red-500 text-red-500' : light ? 'text-foreground/70' : 'text-white',
        )}
      />
    </button>
  )
}
