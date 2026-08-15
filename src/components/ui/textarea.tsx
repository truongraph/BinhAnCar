import * as React from 'react'
import { cn } from '@/lib/utils'

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'flex min-h-[80px] w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm dark:bg-background',
        'placeholder:text-muted-foreground hover:border-muted-foreground/40 transition-[color,box-shadow,border-color]',
        'focus-visible:border-gold focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-gold/20',
        'disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    />
  ),
)
Textarea.displayName = 'Textarea'
