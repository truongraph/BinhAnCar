/** Tách riêng (nhẹ) để popup xe dùng được mà KHÔNG kéo theo cả CarDetailView nặng. */
export const DETAIL_TABS = [
  { label: 'Đặc điểm', id: 'sec-dac-diem' },
  { label: 'Tiện nghi', id: 'sec-tien-nghi' },
  { label: 'Giấy tờ thuê xe', id: 'sec-giay-to' },
  { label: 'Đánh giá', id: 'sec-danh-gia' },
  { label: 'Xe tương tự', id: 'sec-goi-y' },
]

export function scrollToDetailSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
