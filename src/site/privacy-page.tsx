import { Check, Mail, Phone } from 'lucide-react'
import { useSettings } from '@/store/settings'
import { usePageMeta } from '@/hooks/use-page-meta'

const UPDATED = '12/07/2026'

type Sec = { title: string; desc?: string; items?: string[] }

const SECTIONS: Sec[] = [
  {
    title: 'Thông tin thu thập',
    desc: 'Chúng tôi chỉ thu thập những thông tin cần thiết để phục vụ dịch vụ thuê xe:',
    items: ['Họ và tên', 'Số điện thoại / Zalo', 'CCCD / Giấy phép lái xe', 'Thông tin xe (đối với chủ xe ký gửi)'],
  },
  {
    title: 'Mục đích sử dụng',
    desc: 'Thông tin của bạn được sử dụng cho các mục đích dịch vụ sau:',
    items: ['Tư vấn dịch vụ', 'Lập hợp đồng, giao – nhận xe', 'Quản lý lịch thuê và khai thác', 'Chăm sóc khách hàng', 'Xử lý phát sinh và bảo vệ quyền lợi các bên'],
  },
  {
    title: 'Cam kết bảo mật',
    desc: 'Thông tin của khách hàng và chủ xe được bảo mật tuyệt đối, chỉ sử dụng cho mục đích dịch vụ. Chúng tôi cam kết:',
    items: ['Không bán thông tin', 'Không trao đổi với bên thứ ba', 'Không phát tán', 'Không chia sẻ trái phép'],
  },
  {
    title: 'Quản lý dữ liệu xe',
    desc: 'Đối với xe cho thuê, dữ liệu hành trình được dùng để quản lý hợp đồng và đảm bảo an toàn:',
    items: ['GPS giám sát', 'Camera hành trình', 'Dữ liệu hành trình phục vụ quản lý hợp đồng'],
  },
  {
    title: 'Quyền của khách hàng / chủ xe',
    desc: 'Bạn có toàn quyền đối với thông tin cá nhân của mình:',
    items: ['Yêu cầu cập nhật thông tin', 'Điều chỉnh mục đích sử dụng', 'Yêu cầu hạn chế hoặc xoá thông tin'],
  },
  {
    title: 'Phạm vi áp dụng',
    desc: 'Chính sách này áp dụng cho các đối tượng:',
    items: ['Khách thuê xe', 'Chủ xe ký gửi', 'Đối tác', 'Nhân sự Sale / CTV'],
  },
]

export function PrivacyPage() {
  const s = useSettings((x) => x.settings)
  usePageMeta({
    title: `Chính sách bảo mật thông tin - ${s.companyName}`,
    description: `Cách ${s.companyName} thu thập, sử dụng và bảo vệ thông tin khách hàng khi thuê xe tự lái.`,
  })

  return (
    <div className="bg-white">
      <article className="container max-w-3xl py-10 md:py-14">
        {/* Tiêu đề */}
        <header className="border-border border-b pb-6">
          <p className="text-primary text-sm font-semibold uppercase">Chính sách</p>
          <h1 className="mt-1.5 text-3xl font-bold md:text-4xl">Chính sách bảo mật thông tin</h1>
          <p className="text-muted-foreground mt-3 text-sm">Cập nhật lần cuối: {UPDATED}</p>
        </header>

        {/* Mở đầu */}
        <p className="text-muted-foreground mt-8 leading-relaxed">
          {s.companyName} tôn trọng và cam kết bảo vệ thông tin cá nhân của khách hàng và chủ xe. Chính sách này
          giải thích những thông tin chúng tôi thu thập, cách sử dụng và cách bảo vệ chúng khi bạn sử dụng dịch vụ
          thuê xe tự lái của chúng tôi.
        </p>

        {/* Các mục */}
        <div className="mt-8 space-y-9">
          {SECTIONS.map((sec, i) => (
            <section key={sec.title}>
              <h2 className="text-foreground text-xl font-bold">
                {i + 1}. {sec.title}
              </h2>
              {sec.desc && <p className="text-muted-foreground mt-2 leading-relaxed">{sec.desc}</p>}
              {sec.items && (
                <ul className="mt-3 space-y-2">
                  {sec.items.map((it) => (
                    <li key={it} className="flex items-start gap-2.5 text-[15px]">
                      <Check className="text-primary mt-0.5 size-4 shrink-0" />
                      <span>{it}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          {/* Liên hệ */}
          <section className="border-border border-t pt-8">
            <h2 className="text-foreground text-xl font-bold">Liên hệ</h2>
            <p className="text-muted-foreground mt-2 leading-relaxed">
              Để yêu cầu cập nhật, hạn chế hoặc xoá thông tin cá nhân, vui lòng liên hệ với chúng tôi:
            </p>
            <div className="mt-3 space-y-2 text-[15px]">
              {s.hotline && (
                <a href={`tel:${s.hotline.replace(/\s/g, '')}`} className="hover:text-primary flex items-center gap-2.5 font-medium">
                  <Phone className="text-primary size-4 shrink-0" /> {s.hotline}
                </a>
              )}
              {s.email && (
                <a href={`mailto:${s.email}`} className="hover:text-primary flex items-center gap-2.5 font-medium">
                  <Mail className="text-primary size-4 shrink-0" /> {s.email}
                </a>
              )}
            </div>
          </section>
        </div>
      </article>
    </div>
  )
}
