import { forwardRef, type InputHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

// Input dùng chung Web + Admin. Kích thước/bo góc/đổ bóng lấy theo quanlysanbong
// (cao 9, rounded-md, shadow-sm, focus ring 2px). `dark:bg-background` giữ lại
// vì trang quản trị Bình An Car có chế độ tối - bản gốc cố định nền trắng.
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, type, ...props }, ref) => (
    <input
      ref={ref}
      type={type}
      className={cn(
        'flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-sm shadow-sm transition-[color,box-shadow,border-color] dark:bg-background',
        'placeholder:text-muted-foreground hover:border-muted-foreground/40',
        'focus-visible:border-gold focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/20',
        'disabled:cursor-not-allowed disabled:opacity-50 file:border-0 file:bg-transparent file:text-sm file:font-medium',
        className,
      )}
      {...props}
    />
  ),
)
Input.displayName = 'Input'
