/** Tạo link Zalo từ số điện thoại hoặc link đầy đủ đã nhập trong cấu hình. */
export function zaloLink(zalo: string): string {
  const v = (zalo || '').trim()
  if (!v) return '#'
  if (v.startsWith('http')) return v
  if (v.includes('zalo.me')) return 'https://' + v.replace(/^https?:\/\//, '')
  // chỉ còn chữ số → dạng zalo.me/<số>
  const digits = v.replace(/[^\d+]/g, '')
  return `https://zalo.me/${digits}`
}
