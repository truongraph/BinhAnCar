export interface CarListItem {
  id: string
  licensePlate: string
  brand: string
  model: string
  version: string
  year: number
  seats: number
  fuel: string
  transmission: string
  features: string[]
  coverImage: string | null
  /** URL toàn bộ ảnh (ảnh bìa đứng đầu) - dùng cho nút lật ảnh trên thẻ xe. */
  gallery: string[]
  dailyPrice: number | null
  /**
   * Ghi chú giá hiện THAY cho giá ngày, VD: "7.000.000đ / 100km / 10 tiếng".
   * Dùng cho xe chỉ nhận chạy có tài. Trống thì dùng giá ngày như thường.
   */
  priceNote?: string
  ratingAvg: number
  ratingCount: number
  tripCount: number
  location: string | null
  discount: number
  discountType: 'PERCENT' | 'AMOUNT' | null
  status: string
  vehicleType?: string | null
}

export interface CarPrice {
  kind: string
  amount: number
}

export interface CarDetail extends CarListItem {
  brandId: string
  modelId: string
  vehicleTypeId: string | null
  color: string
  fuelConsumption: number | null
  description: string | null
  terms: string | null
  kmLimitEnabled: boolean
  kmPerDay: number | null
  kmOverageFee: number | null
  deliveryEnabled: boolean
  deliveryMaxKm: number | null
  deliveryFeePerKm: number | null
  deliveryFreeKm: number | null
  collateralType: 'NONE' | 'CASH' | 'MOTORBIKE'
  collateralAmount: number | null
  images: { url: string; isCover: boolean }[]
  prices: CarPrice[]
}

export interface CarReview {
  id: string
  rating: number
  comment: string | null
  user: string
  createdAt: string
}
