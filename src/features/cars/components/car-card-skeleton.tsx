import { Card } from '@/components/ui/card'

/** Khung xương thẻ xe - hiển thị khi đang tải danh sách. */
export function CarCardSkeleton() {
  return (
    <Card className="p-2.5">
      <div className="bg-muted aspect-[16/10] animate-pulse rounded-xl" />
      <div className="px-1.5 pb-1 pt-3">
        <div className="bg-muted h-4 w-3/4 animate-pulse rounded" />
        <div className="mt-3 flex gap-2">
          <div className="bg-muted h-3 w-14 animate-pulse rounded" />
          <div className="bg-muted h-3 w-12 animate-pulse rounded" />
          <div className="bg-muted h-3 w-16 animate-pulse rounded" />
        </div>
        <div className="border-border mt-3 flex items-center justify-between border-t pt-3">
          <div className="bg-muted h-5 w-20 animate-pulse rounded-full" />
          <div className="bg-muted h-4 w-14 animate-pulse rounded" />
        </div>
      </div>
    </Card>
  )
}

/** Lưới skeleton nhiều thẻ. */
export function CarGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <CarCardSkeleton key={i} />
      ))}
    </div>
  )
}
