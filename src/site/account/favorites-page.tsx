import { Car, Cog, Fuel, Heart, HeartOff, MapPin, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, buttonVariants } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { FUEL_LABELS, TRANSMISSION_LABELS } from '@/features/cars/constants'
import { useSearchCars } from '@/features/cars/hooks/use-cars'
import type { CarListItem } from '@/features/cars/types'
import { useFavoriteIds } from '@/features/favorites/favorite-button'
import { useFavorites } from '@/store/favorites'
import { cn } from '@/lib/utils'
import { carPath } from '@/features/cars/url'

function FavoriteCard({ car }: { car: CarListItem }) {
  const toggle = useFavorites((s) => s.toggle)
  const priceK = car.dailyPrice != null ? `${Math.round(car.dailyPrice / 1000).toLocaleString('vi-VN')}K` : '-'

  return (
    <Card className="overflow-hidden p-0 transition hover:shadow-md">
      <div className="flex">
        {/* Ảnh */}
        <Link to={carPath(car)} className="bg-muted relative aspect-[4/3] w-28 shrink-0 overflow-hidden sm:w-44">
          {car.coverImage ? (
            <img src={car.coverImage} alt={`${car.brand} ${car.model}`} className="h-full w-full object-cover" />
          ) : (
            <div className="text-muted-foreground grid h-full place-items-center"><Car className="size-8" /></div>
          )}
        </Link>

        {/* Nội dung */}
        <div className="min-w-0 flex-1 p-3 sm:p-4">
          <Link to={carPath(car)} className="hover:text-primary block">
            <h3 className="truncate text-sm font-bold uppercase sm:text-base">
              {[car.brand, car.model, car.version, car.year].filter(Boolean).join(' ')}
            </h3>
          </Link>
          <div className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1"><Cog className="size-3.5" />{TRANSMISSION_LABELS[car.transmission] ?? car.transmission}</span>
            <span className="inline-flex items-center gap-1"><Users className="size-3.5" />{car.seats} chỗ</span>
            <span className="inline-flex items-center gap-1"><Fuel className="size-3.5" />{FUEL_LABELS[car.fuel] ?? car.fuel}</span>
          </div>
          {car.location && (
            <div className="text-muted-foreground mt-1.5 flex items-center gap-1 text-xs">
              <MapPin className="size-3.5 shrink-0" />
              <span className="truncate">{car.location}</span>
            </div>
          )}
          <div className="text-primary mt-2 text-base font-extrabold sm:text-lg">
            {priceK}<span className="text-muted-foreground text-xs font-medium">/ngày</span>
          </div>
        </div>
      </div>

      {/* Hành động - full-width dưới đáy, chia đều */}
      <div className="border-border flex gap-2 border-t p-2.5">
        <Button
          variant="outline"
          size="sm"
          onClick={() => void toggle(car.id)}
          className="text-brand-green hover:text-brand-green border-brand-green/40 hover:bg-brand-green/5 flex-1 gap-1.5"
        >
          <HeartOff className="size-4" /> Bỏ thích
        </Button>
        <Link to={carPath(car)} className={cn(buttonVariants({ size: 'sm' }), 'flex-1')}>Xem chi tiết</Link>
      </div>
    </Card>
  )
}

export function FavoritesPage() {
  const ids = useFavoriteIds()
  const { data, isLoading } = useSearchCars({ limit: 1000 })
  const cars = (data?.data ?? []).filter((c) => ids.includes(c.id))

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2">
        <h2 className="flex items-center gap-2 text-lg font-bold sm:text-xl">
          <Heart className="text-primary size-5" /> Xe yêu thích
        </h2>
        {cars.length > 0 && (
          <span className="bg-primary/10 text-primary rounded-full px-2.5 py-0.5 text-sm font-semibold">{cars.length}</span>
        )}
      </div>

      {isLoading ? (
        <div className="space-y-3.5">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-xl" />)}
        </div>
      ) : cars.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
            <div className="bg-secondary text-muted-foreground grid size-16 place-items-center rounded-full">
              <Heart className="size-8" />
            </div>
            <p className="font-medium">Chưa có xe yêu thích</p>
            <p className="text-muted-foreground text-sm">Nhấn biểu tượng trái tim trên mỗi xe để lưu vào đây.</p>
            <Button asChild className="mt-1"><Link to="/search">Khám phá kho xe</Link></Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3.5 grid-cols-1 sm:grid-cols-2 lg:grid-cols-2">
          {cars.map((car) => <FavoriteCard key={car.id} car={car} />)}
        </div>
      )}
    </div>
  )
}
