import { format } from 'date-fns'
import { vi } from 'date-fns/locale'
import { CalendarIcon } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'
import { Button } from './button'
import { Calendar } from './calendar'
import { Popover, PopoverContent, PopoverTrigger } from './popover'

interface DatePickerProps {
  value?: string // YYYY-MM-DD
  onChange?: (value: string) => void
  placeholder?: string
  className?: string
  disabled?: boolean
  minDate?: string
}

const toISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Ô chọn ngày (Popover + Calendar). Giá trị dạng chuỗi YYYY-MM-DD. */
export function DatePicker({
  value,
  onChange,
  placeholder = 'Chọn ngày',
  className,
  disabled,
  minDate,
}: DatePickerProps) {
  const [open, setOpen] = useState(false)
  const date = value ? new Date(`${value}T00:00:00`) : undefined
  const min = minDate ? new Date(`${minDate}T00:00:00`) : undefined

  return (
    <Popover modal open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn('bg-white dark:bg-background w-full justify-start text-left font-normal', !date && 'text-muted-foreground', className)}
        >
          <CalendarIcon className="mr-2 size-4" />
          {date ? format(date, 'dd/MM/yyyy', { locale: vi }) : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="p-0">
        <Calendar
          mode="single"
          selected={date}
          disabled={min ? { before: min } : undefined}
          startMonth={min}
          onSelect={(d) => {
            onChange?.(d ? toISO(d) : '')
            setOpen(false)
          }}
          locale={vi}
          autoFocus
        />
      </PopoverContent>
    </Popover>
  )
}
