import { SlidersHorizontal } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { RangeSlider } from '@/components/ui/range-slider'
import { cn } from '@/lib/utils'
import { CONSUMPTION_RANGE, PRICE_RANGE, YEAR_RANGE } from '../constants'
import { useCatalogOptions } from '@/features/catalog/hooks/use-brands'
import { money } from './filter-controls'

interface Props {
  get: (k: string) => string
  set: (k: string, v: string) => void
  setMany: (patch: Record<string, string>) => void
}

export function AdvancedFilterModal({ get, set, setMany }: Props) {
  const [open, setOpen] = useState(false)
  const { data: seatOpts = [] } = useCatalogOptions('SEATS')

  const minP = Number(get('minPrice')) || PRICE_RANGE.min
  const maxP = Number(get('maxPrice')) || PRICE_RANGE.max
  const cons = Number(get('maxConsumption')) || CONSUMPTION_RANGE.max
  const yFrom = Number(get('yearFrom')) || YEAR_RANGE.min
  const yTo = Number(get('yearTo')) || YEAR_RANGE.max
  const active = !!(
    get('minPrice') ||
    get('maxPrice') ||
    get('maxConsumption') ||
    get('seats') ||
    get('yearFrom') ||
    get('yearTo')
  )

  const [price, setPrice] = useState<[number, number]>([minP, maxP])
  const [consumption, setConsumption] = useState<[number, number]>([CONSUMPTION_RANGE.min, cons])
  const [year, setYear] = useState<[number, number]>([yFrom, yTo])
  useEffect(() => setPrice([minP, maxP]), [minP, maxP])
  useEffect(() => setConsumption([CONSUMPTION_RANGE.min, cons]), [cons])
  useEffect(() => setYear([yFrom, yTo]), [yFrom, yTo])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 py-1.5 text-sm font-semibold transition',
          active
            ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary/30'
            : 'border-border font-medium hover:border-primary/50',
        )}
      >
        <SlidersHorizontal className="size-4" />
        Bộ lọc
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md" allowBackdropClose>
          <DialogHeader>
            <DialogTitle>Bộ lọc nâng cao</DialogTitle>
          </DialogHeader>

          <DialogBody className="space-y-6">
            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold">Khoảng giá (đ/ngày)</h3>
              <RangeSlider
                min={PRICE_RANGE.min}
                max={PRICE_RANGE.max}
                step={PRICE_RANGE.step}
                value={price}
                onChange={setPrice}
                format={money}
                onCommit={([lo, hi]) =>
                  setMany({
                    minPrice: lo > PRICE_RANGE.min ? String(lo) : '',
                    maxPrice: hi < PRICE_RANGE.max ? String(hi) : '',
                  })
                }
              />
            </section>

            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold">Mức tiêu thụ nhiên liệu (L/100km)</h3>
              <RangeSlider
                min={CONSUMPTION_RANGE.min}
                max={CONSUMPTION_RANGE.max}
                step={CONSUMPTION_RANGE.step}
                value={consumption}
                onChange={([, hi]) => setConsumption([CONSUMPTION_RANGE.min, hi])}
                onCommit={([, hi]) => set('maxConsumption', hi < CONSUMPTION_RANGE.max ? String(hi) : '')}
                format={(n) => `${n} L`}
              />
            </section>

            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold">Năm sản xuất</h3>
              <RangeSlider
                min={YEAR_RANGE.min}
                max={YEAR_RANGE.max}
                step={YEAR_RANGE.step}
                value={year}
                onChange={setYear}
                onCommit={([lo, hi]) =>
                  setMany({
                    yearFrom: lo > YEAR_RANGE.min ? String(lo) : '',
                    yearTo: hi < YEAR_RANGE.max ? String(hi) : '',
                  })
                }
              />
            </section>

            <section className="space-y-2.5">
              <h3 className="text-sm font-semibold">Số chỗ</h3>
              <div className="flex flex-wrap gap-2">
                {[{ value: '', label: 'Tất cả' }, ...seatOpts.map((s) => ({ value: s.value, label: s.label }))].map(
                  (o) => (
                    <button
                      key={o.value}
                      type="button"
                      onClick={() => set('seats', o.value)}
                      className={cn(
                        'rounded-full border px-3.5 py-1.5 text-sm font-medium transition',
                        get('seats') === o.value
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-border hover:border-primary/50',
                      )}
                    >
                      {o.label}
                    </button>
                  ),
                )}
              </div>
            </section>
          </DialogBody>

          <DialogFooter className="flex-row items-center gap-3">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() =>
                setMany({
                  minPrice: '',
                  maxPrice: '',
                  maxConsumption: '',
                  seats: '',
                  yearFrom: '',
                  yearTo: '',
                })
              }
            >
              Xoá lọc
            </Button>
            <Button variant="brand" className="flex-1" onClick={() => setOpen(false)}>
              Xong
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
