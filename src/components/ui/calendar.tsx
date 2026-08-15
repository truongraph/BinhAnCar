import { ChevronLeft, ChevronRight } from 'lucide-react'
import { vi } from 'date-fns/locale'
import { DayPicker } from 'react-day-picker'
import { cn } from '@/lib/utils'
import { buttonVariants } from './button'

export type CalendarProps = React.ComponentProps<typeof DayPicker> & {
  /** Trả về giá hiển thị dưới số ngày (vd "941K"); có → bật chế độ hiện giá. */
  dayPrice?: (date: Date) => string | undefined
}

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

/** Lịch chọn ngày (react-day-picker v10) - style shadcn, tiếng Việt. */
function Calendar({
  className,
  classNames,
  showOutsideDays = true,
  captionLayout = 'dropdown',
  startMonth,
  endMonth,
  dayPrice,
  ...props
}: CalendarProps) {
  const priceMode = Boolean(dayPrice)
  const now = new Date()
  const _startMonth = startMonth ?? new Date(now.getFullYear() - 5, 0)
  const _endMonth = endMonth ?? new Date(now.getFullYear() + 5, 11)
  return (
    <DayPicker
      locale={vi}
      captionLayout={captionLayout}
      startMonth={_startMonth}
      endMonth={_endMonth}
      formatters={{
        formatCaption: (date) => `Tháng ${date.getMonth() + 1} ${date.getFullYear()}`,
        formatMonthDropdown: (date) => `Tháng ${date.getMonth() + 1}`,
        formatYearDropdown: (date) => `${date.getFullYear()}`,
        formatWeekdayName: (date) => WEEKDAYS[date.getDay()] ?? '',
      }}
      showOutsideDays={showOutsideDays}
      className={cn('relative p-3', className)}
      classNames={{
        months: 'flex flex-col sm:flex-row gap-6',
        month: 'flex flex-col gap-3',
        month_caption: 'flex justify-center  items-center h-10',
        caption_label: 'text-base font-semibold',
        dropdowns: 'flex items-center justify-center gap-2 relative -top-1',
        dropdown_root: 'relative',
        dropdown: 'cursor-pointer',
        nav: 'pointer-events-none absolute inset-x-3 top-3 flex items-center justify-between',
        button_previous: cn(buttonVariants({ variant: 'outline' }), 'pointer-events-auto size-8 p-0'),
        button_next: cn(buttonVariants({ variant: 'outline' }), 'pointer-events-auto size-8 p-0'),
        month_grid: 'w-full border-collapse',
        weekdays: 'flex',
        weekday: cn('text-muted-foreground font-medium text-[0.85rem]', priceMode ? 'w-10 sm:w-12' : 'w-10'),
        week: 'flex w-full mt-0.5',
        day: priceMode
          ? 'relative w-10 sm:w-12 p-0 text-center'
          : 'relative size-10 p-0 text-center text-[0.95rem]',
        day_button: priceMode
          ? cn(
              buttonVariants({ variant: 'ghost' }),
              'flex h-10 w-10 sm:w-12 flex-col items-center justify-center gap-0.5 rounded-none p-0 font-normal',
            )
          : cn(buttonVariants({ variant: 'ghost' }), 'size-10 rounded-none p-0 font-normal'),
        selected:
          '[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:rounded-none [&>button]:hover:!bg-primary [&>button]:hover:!text-primary-foreground',
        range_start:
          'bg-primary/15 [&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:font-semibold [&>button]:rounded-none [&>button]:hover:!bg-primary [&>button]:hover:!text-primary-foreground',
        range_end:
          'bg-primary/15 [&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:font-semibold [&>button]:rounded-none [&>button]:hover:!bg-primary [&>button]:hover:!text-primary-foreground',
        range_middle:
          'bg-primary/15 [&>button]:bg-transparent [&>button]:!text-foreground [&>button]:font-semibold [&>button]:rounded-none [&>button]:hover:!bg-transparent [&>button]:hover:!text-foreground',
        today: '[&>button]:font-semibold [&>button]:text-primary',
        outside: 'text-muted-foreground opacity-40',
        disabled: 'text-muted-foreground opacity-40',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) =>
          orientation === 'left' ? (
            <ChevronLeft className="size-4" />
          ) : (
            <ChevronRight className="size-4" />
          ),
        Dropdown: ({ options, value, onChange, 'aria-label': ariaLabel }) => {
          const isYear = (options?.length ?? 0) > 12
          return (
            <select
              value={value}
              onChange={onChange}
              aria-label={ariaLabel}
              className={cn(
                'border-input focus:border-primary hover:bg-accent dark:bg-card flex h-8 cursor-pointer rounded-md border bg-white px-2 text-center text-sm font-semibold outline-none transition',
                isYear ? 'w-[84px]' : 'w-[104px]',
              )}
            >
              {options?.map((o) => (
                <option key={o.value} value={o.value} disabled={o.disabled}>
                  {o.label}
                </option>
              ))}
            </select>
          )
        },
        ...(priceMode
          ? {
              DayButton: ({ day, modifiers, className: cls, children: _c, ...rest }) => {
                const price = dayPrice?.(day.date)
                const showPrice = price && (modifiers.busy || !modifiers.disabled)
                return (
                  <button className={cls} {...rest}>
                    <span className="text-[0.95rem] font-medium leading-none">{day.date.getDate()}</span>
                    {showPrice && (
                      <span className="text-[10px] font-medium leading-none opacity-40">{price}</span>
                    )}
                  </button>
                )
              },
            }
          : {}),
      }}
      {...props}
    />
  )
}
Calendar.displayName = 'Calendar'

export { Calendar }
