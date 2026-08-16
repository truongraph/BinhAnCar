/* =====================================================================
   KHO ẢNH CLOUDFLARE R2 - PHẦN CHẠY Ở TRÌNH DUYỆT
   ---------------------------------------------------------------------
   Cách tải một tấm ảnh lên:
     1. Xin máy chủ (/api/r2) một đường dẫn có chữ ký, hạn 5 phút.
     2. PUT thẳng tệp lên R2 bằng đường dẫn đó - tệp KHÔNG đi qua máy chủ của
        mình, nên không dính giới hạn dung lượng và cũng nhanh hơn.
     3. Lưu vào cơ sở dữ liệu đường dẫn công khai trả về.

   Chưa cấu hình R2 (thiếu VITE_R2_PUBLIC_URL) thì `r2Enabled` = false và mọi
   chỗ gọi sẽ tự quay về dùng Supabase Storage như cũ.
   ===================================================================== */

import { supabase, supabaseAdmin } from '@/lib/supabase'

const PUBLIC_URL = (import.meta.env.VITE_R2_PUBLIC_URL as string | undefined)?.replace(/\/$/, '') ?? ''

/** Đã bật kho ảnh R2 chưa. */
export const r2Enabled = !!PUBLIC_URL

/**
 * Gọi /api/r2 kèm phiên đăng nhập của quản trị viên.
 *
 * Dự án có HAI phiên tách biệt: `supabase` cho khách ngoài website và
 * `supabaseAdmin` cho khu vực /admin (storageKey riêng, để đăng nhập hai tài
 * khoản song song trên cùng trình duyệt mà không đá nhau). Người tải ảnh lên
 * luôn là quản trị viên nên phải lấy phiên ở client ADMIN trước; hỏi nhầm phiên
 * khách sẽ luôn trống và báo "hết hạn đăng nhập" dù vừa đăng nhập xong.
 */
async function call<T>(action: string, body: Record<string, unknown> = {}, query = ''): Promise<T> {
  const admin = (await supabaseAdmin?.auth.getSession())?.data.session ?? null
  const guest = admin ? null : ((await supabase?.auth.getSession())?.data.session ?? null)
  const token = (admin ?? guest)?.access_token
  if (!token) throw new Error('Phiên đăng nhập đã hết hạn, hãy đăng nhập lại.')

  const res = await fetch(`/api/r2?action=${action}${query}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  })

  /* Máy chủ nhỏ /api/r2 chỉ chạy trên Vercel. Chạy `npm run dev` ở máy thì mọi
     đường dẫn đều rơi về index.html, nên nhận được HTML chứ không phải JSON -
     báo rõ ra thay vì ném lỗi "Unexpected token <" khó hiểu. */
  if (!res.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Không gọi được /api/r2. Chức năng này chỉ chạy trên bản đã deploy lên Vercel.')
  }

  const json = (await res.json()) as T & { error?: string }
  if (!res.ok) throw new Error(json.error || `Kho ảnh trả về lỗi ${res.status}`)
  return json
}

/** Tên tệp ngẫu nhiên, giữ nguyên phần mở rộng. */
function randomKey(folder: string, file: File) {
  const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(8)))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
  return `${folder}/${rand}.${ext}`
}

/** Đẩy một tệp đã nén lên R2, trả về đường dẫn công khai để lưu vào CSDL. */
export async function uploadToR2(file: File, folder: string): Promise<string> {
  const key = randomKey(folder, file)
  const { uploadUrl, publicUrl } = await call<{ uploadUrl: string; publicUrl: string }>('sign', { key })

  const put = await fetch(uploadUrl, {
    method: 'PUT',
    headers: {
      'content-type': file.type || 'application/octet-stream',
      /* Không gắn Cache-Control thì Cloudflare KHÔNG lưu đệm ở biên (mỗi lượt
         xem đều phải chạy về tận kho R2 - trên mạng di động là chậm thấy rõ).
         Tên tệp sinh ngẫu nhiên, sửa ảnh là tên khác nên đặt hạn dài thoải mái. */
      'cache-control': 'public, max-age=31536000, immutable',
    },
    body: file,
  })
  if (!put.ok) {
    throw new Error(
      put.status === 0 || put.type === 'opaque'
        ? 'Trình duyệt bị chặn khi tải lên R2 - kiểm tra lại phần CORS của bucket.'
        : `Tải ảnh lên R2 không được (${put.status}).`,
    )
  }
  return publicUrl
}

export interface R2File { key: string; url: string; size: number; modified: string }

/** Liệt kê ảnh trong kho (dùng cho màn hình Thư viện ảnh). */
export async function listR2Files(prefix = ''): Promise<R2File[]> {
  const { files } = await call<{ files: R2File[] }>('list', {}, `&prefix=${encodeURIComponent(prefix)}`)
  return files
}

/** Xoá một ảnh khỏi kho. */
export async function deleteR2File(key: string): Promise<void> {
  await call('delete', { key })
}

/** Ảnh này có đang nằm trên R2 không (dựa vào đường dẫn công khai). */
export const isR2Url = (url: string) => !!PUBLIC_URL && url.startsWith(`${PUBLIC_URL}/`)

/** Cắt phần đầu để lấy lại key - ngược với publicUrl. */
export const r2KeyFromUrl = (url: string) => (isR2Url(url) ? url.slice(PUBLIC_URL.length + 1) : '')
