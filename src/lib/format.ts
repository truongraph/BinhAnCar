const _vnd = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 })
const _num = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 })

/** Số tiền kèm ký hiệu ₫. */
export function formatVnd(amount: number | null | undefined): string {
  if (amount == null) return '-'
  return _vnd.format(amount)
}

/** Số tiền có phân tách hàng nghìn nhưng KHÔNG kèm ký hiệu ₫. */
export function formatMoney(amount: number | null | undefined): string {
  if (amount == null) return '-'
  return _num.format(amount)
}

/** Bỏ dấu tiếng Việt để tìm kiếm không phân biệt dấu. */
export function normalizeVN(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
}

/** Định dạng giá kiểu "1.200.000 đ". */
export function formatPrice(n: number | null | undefined): string {
  if (n == null || isNaN(n)) return 'Liên hệ'
  return new Intl.NumberFormat('vi-VN').format(Math.round(n)) + ' đ'
}

/** Rút gọn giá "1.200K" / "1,2tr" cho card. */
export function formatPriceShort(n: number | null | undefined): string {
  if (n == null || isNaN(n) || n <= 0) return 'Liên hệ'
  if (n >= 1_000_000) {
    const v = n / 1_000_000
    return (Number.isInteger(v) ? v.toString() : v.toFixed(1).replace('.', ',')) + ' tr'
  }
  return Math.round(n / 1000) + 'K'
}

/** Chuỗi nhóm hàng nghìn khi nhập giá trong form. */
export function groupThousands(v: string | number): string {
  const digits = String(v).replace(/\D/g, '')
  if (!digits) return ''
  return new Intl.NumberFormat('vi-VN').format(Number(digits))
}

export function parseThousands(v: string): number | null {
  const digits = String(v).replace(/\D/g, '')
  return digits ? Number(digits) : null
}

/** Giá sau khi áp giảm giá. */
export function discountedPrice(
  price: number | null,
  discount: number,
  type: 'PERCENT' | 'AMOUNT' | null,
): number | null {
  if (price == null) return null
  if (!discount || !type) return price
  if (type === 'PERCENT') return Math.max(0, Math.round(price * (1 - discount / 100)))
  return Math.max(0, price - discount)
}

export function formatDate(iso: string | undefined): string {
  if (!iso) return ''
  try {
    return new Date(iso).toLocaleString('vi-VN', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    })
  } catch { return iso }
}
