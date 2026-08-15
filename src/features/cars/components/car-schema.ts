import { z } from 'zod'

/** Kiểu giảm giá - chuỗi rỗng nghĩa là không giảm. */
export const DISCOUNT_TYPES = ['', 'PERCENT', 'AMOUNT'] as const

/**
 * Schema form xe. Các ô tiền/số giữ dạng CHUỖI CHỈ CHỨA SỐ vì ô nhập có định dạng
 * riêng (chấm phân cách nghìn, biển số in hoa) - quy đổi sang number lúc gửi.
 */
export const carSchema = z.object({
  brandId: z.string().min(1, 'Chọn hãng xe'),
  modelId: z.string().min(1, 'Chọn mẫu xe'),
  vehicleTypeId: z.string(),
  licensePlate: z.string(),
  version: z.string(),
  year: z.string().min(1, 'Chọn năm sản xuất'),
  color: z.string(),
  seats: z.string().min(1, 'Chọn số ghế'),
  fuel: z.string().min(1),
  transmission: z.string().min(1),
  fuelConsumption: z.string(),
  description: z.string(),
  status: z.string(),
  // Cố ý KHÔNG bắt buộc: xe chỉ nhận chạy có tài thì bỏ trống, website hiện
  // "Liên hệ" (hoặc hiện dòng ghi chú giá bên dưới).
  daily: z.string(),
  priceNote: z.string(),
  weekend: z.string(),
  holiday: z.string(),
  monthly: z.string(),
  discount: z.string(),
  discountType: z.enum(DISCOUNT_TYPES),
})
  // Đã chọn kiểu giảm giá thì buộc phải nhập mức giảm.
  .refine((v) => !v.discountType || !!v.discount, {
    path: ['discount'],
    message: 'Nhập mức giảm hoặc bỏ chọn kiểu giảm giá',
  })
  // Giảm theo số tiền không được vượt giá ngày.
  .refine((v) => v.discountType !== 'AMOUNT' || Number(v.discount || 0) <= Number(v.daily || 0), {
    path: ['discount'],
    message: 'Số tiền giảm không được lớn hơn giá ngày',
  })

export type CarFormValues = z.infer<typeof carSchema>

export const CAR_FORM_DEFAULTS: CarFormValues = {
  brandId: '',
  modelId: '',
  vehicleTypeId: '',
  licensePlate: '',
  version: '',
  year: String(new Date().getFullYear()),
  color: '',
  seats: '5',
  fuel: 'GASOLINE',
  transmission: 'AUTOMATIC',
  fuelConsumption: '',
  description: '',
  status: 'AVAILABLE',
  daily: '',
  priceNote: '',
  weekend: '',
  holiday: '',
  monthly: '',
  discount: '',
  discountType: '',
}
