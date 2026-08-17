/* =====================================================================
   ĐƯỜNG DẪN TRANG CHI TIẾT XE
   ---------------------------------------------------------------------
   Trước đây địa chỉ chỉ có mã máy:

       /cars/c00cbfe1-0332-45df-b577-333b87128c50

   Nhìn vào không biết là xe gì, và Google hiện dòng phân cấp dưới kết quả tìm
   kiếm cũng ra một chuỗi vô nghĩa. Nay ghép tên xe lên trước:

       /cars/toyota-camry-2020-c00cbfe1-0332-45df-b577-333b87128c50

   CỐ Ý GIỮ NGUYÊN cả mã ở cuối chứ không rút gọn: mã vẫn là thứ dùng để tra
   xe, nên MỌI ĐƯỜNG DẪN CŨ đã chia sẻ trên Facebook/Zalo vẫn mở đúng xe đó -
   không cần bảng chuyển hướng, không sợ gãy link. Phần tên phía trước đổi thế
   nào cũng được (đổi tên xe, sửa năm) mà link cũ vẫn chạy.
   ===================================================================== */

/** Mã xe là UUID: 8-4-4-4-12 chữ số hex, luôn nằm ở CUỐI đường dẫn. */
const UUID_AT_END = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i

/** Bỏ dấu tiếng Việt, đổi thành chuỗi chỉ có chữ thường - số - gạch ngang. */
function slugify(s: string): string {
  return (s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

/** Các trường tên xe - nhận cả shape của website lẫn của backend. */
export interface CarNameParts {
  id: string
  brand?: string | null
  model?: string | null
  version?: string | null
  year?: number | null
}

/** Đường dẫn đầy đủ tới trang chi tiết một chiếc xe. */
export function carPath(car: CarNameParts): string {
  const name = slugify([car.brand, car.model, car.version, car.year].filter(Boolean).join(' '))
  return name ? `/cars/${name}-${car.id}` : `/cars/${car.id}`
}

/**
 * Lấy lại mã xe từ tham số trên URL.
 * Nhận cả dạng mới ("toyota-camry-2020-<mã>") lẫn dạng cũ (chỉ có mã).
 */
export function carIdFromParam(param: string | undefined): string {
  if (!param) return ''
  return UUID_AT_END.exec(param)?.[1] ?? param
}
