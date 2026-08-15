import {
  Briefcase, Building2, Gift, Heart, HeartHandshake, LifeBuoy, Palmtree, Quote, Repeat, ShieldCheck, Star, Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { usePageMeta } from '@/hooks/use-page-meta'
import { useSettings } from '@/store/settings'
import { zaloLink } from '@/site/zalo'
import {
  ArrowButton, BODY_GAP, IconCard, PageHero, SectionHeading, SectionShell, StatRow, type StatItem,
} from '@/site/parts'
import { Reveal, RevealGroup } from '@/components/motion'
import { cn } from '@/lib/utils'

/** Nhóm khách hàng đang phục vụ. */
const SEGMENTS = [
  { icon: Users, title: 'Khách cá nhân', desc: 'Đi làm, đi công việc trong thành phố hoặc về quê ngày lễ - xe nhỏ gọn, dễ lái, tiết kiệm.' },
  { icon: Heart, title: 'Gia đình', desc: 'MPV 7 chỗ rộng rãi cho cả nhà, ghế êm, khoang hành lý lớn cho chuyến đi dài.' },
  { icon: Briefcase, title: 'Khách công tác', desc: 'Xe đời mới, ngoại hình sạch đẹp, phù hợp gặp đối tác. Giao xe tại sân bay, khách sạn.' },
  { icon: Palmtree, title: 'Nhóm du lịch', desc: 'Thuê nhiều ngày, nhiều xe theo đoàn - có mức giá riêng cho thuê dài ngày.' },
  { icon: Building2, title: 'Doanh nghiệp', desc: 'Hợp đồng thuê theo tháng, xuất hoá đơn đầy đủ, ưu tiên xe cố định cho công ty.' },
  { icon: Repeat, title: 'Khách quen', desc: 'Khách thuê lại được ưu tiên giữ xe theo lịch và hỗ trợ giá tốt hơn.' },
]

/** Quyền lợi khi thuê xe. */
const BENEFITS = [
  { icon: ShieldCheck, title: 'Hợp đồng rõ ràng', desc: 'Mọi khoản phí, thời gian nhận – trả xe đều ghi trong hợp đồng trước khi bàn giao.' },
  { icon: LifeBuoy, title: 'Cứu hộ dọc đường', desc: 'Gặp sự cố chỉ cần gọi hotline: giữ nguyên hiện trường, chúng tôi hướng dẫn xử lý ngay.' },
  { icon: Gift, title: 'Ưu đãi thuê dài ngày', desc: 'Thuê nhiều ngày hoặc theo tháng có mức giá riêng, tiết kiệm đáng kể.' },
  { icon: HeartHandshake, title: 'Tư vấn thật, không bán ép', desc: 'Chúng tôi gợi ý dòng xe phù hợp nhu cầu và ngân sách, kể cả xe giá thấp hơn.' },
]

const STATS: StatItem[] = [
  { to: 5000, suffix: '+', label: 'Chuyến đi đã bàn giao' },
  { to: 98, suffix: '%', label: 'Khách hài lòng dịch vụ' },
  { to: 60, suffix: '%', label: 'Khách thuê lại lần sau' },
  { to: 24, suffix: '/7', label: 'Hỗ trợ khi cần' },
]

export function CustomersPage() {
  const s = useSettings((x) => x.settings)
  const items = s.testimonials.filter((t) => t.name.trim() || t.content.trim())
  const avgRating = items.length
    ? (items.reduce((sum, t) => sum + (t.rating || 5), 0) / items.length).toFixed(1)
    : '5.0'

  usePageMeta({
    title: `Khách hàng - ${s.companyName}`,
    description: 'Phản hồi khách hàng, quyền lợi khi thuê xe tự lái và các nhóm khách hàng chúng tôi đang phục vụ.',
  })

  return (
    <div className="bg-white">
      <PageHero
        eyebrow="Khách hàng"
        title="Khách hàng nói gì về chúng tôi"
        subtitle="Mỗi chuyến đi là một lần chúng tôi được đánh giá. Đây là phản hồi thật và quyền lợi bạn nhận được khi thuê xe."
      />

      {/* Phản hồi khách hàng */}
      <SectionShell tone="white">
        <SectionHeading
          eyebrow={`Điểm đánh giá trung bình ${avgRating}/5`}
          title="Phản hồi từ người đã thuê xe"
          subtitle="Nội dung được giữ nguyên như khách gửi cho chúng tôi."
        />

        {items.length > 0 && (
          <RevealGroup className={cn(BODY_GAP, 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3')}>
            {items.map((t) => (
              <div key={t.id} className="border-border bg-card flex flex-col rounded-2xl border p-6">
                <div className="flex items-center justify-between">
                  <div className="flex gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star key={i} className={cn('size-4', i < t.rating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/25')} />
                    ))}
                  </div>
                  <Quote className="text-primary/20 size-7" />
                </div>
                <p className="text-foreground/90 mt-4 flex-1 text-sm leading-relaxed">&ldquo;{t.content}&rdquo;</p>
                <div className="border-border mt-5 flex items-center gap-3 border-t pt-4">
                  <span className="bg-secondary text-muted-foreground grid size-10 shrink-0 place-items-center overflow-hidden rounded-full text-sm font-bold">
                    {t.avatar ? <img src={t.avatar} alt="" className="size-full object-cover" /> : t.name.charAt(0).toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">{t.name}</div>
                    <div className="text-muted-foreground truncate text-xs">{t.role}</div>
                  </div>
                </div>
              </div>
            ))}
          </RevealGroup>
        )}

        <StatRow items={STATS} className="mt-14" />
      </SectionShell>

      {/* Nhóm khách hàng phục vụ */}
      <SectionShell tone="muted">
        <SectionHeading
          eyebrow="Chúng tôi phục vụ ai"
          title="Mỗi nhu cầu có một dòng xe phù hợp"
          subtitle="Nói rõ chuyến đi của bạn, chúng tôi gợi ý xe và mức giá hợp lý nhất."
        />
        <RevealGroup className={cn(BODY_GAP, 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3')}>
          {SEGMENTS.map((seg) => (
            <IconCard key={seg.title} icon={seg.icon} title={seg.title} desc={seg.desc} />
          ))}
        </RevealGroup>
      </SectionShell>

      {/* Quyền lợi khách hàng */}
      <SectionShell tone="white">
        <SectionHeading eyebrow="Quyền lợi khách hàng" title="Thuê xe ở đây bạn được gì" />
        <RevealGroup className={cn(BODY_GAP, 'grid gap-5 sm:grid-cols-2 lg:grid-cols-4')}>
          {BENEFITS.map((b) => (
            <IconCard key={b.title} icon={b.icon} title={b.title} desc={b.desc} />
          ))}
        </RevealGroup>
        <Reveal delay={0.1} className="mt-10 flex flex-wrap justify-center gap-3">
          <ArrowButton to="/search">Xem kho xe</ArrowButton>
          <ArrowButton to="/gioi-thieu" variant="outline">Về chúng tôi</ArrowButton>
        </Reveal>
      </SectionShell>

      {/* Mời gửi đánh giá */}
      <SectionShell tone="muted">
        <Reveal>
          <div className="border-border bg-card rounded-2xl border px-6 py-12 text-center md:px-12">
            <h2 className="text-[1.5rem] font-extrabold md:text-[2rem]">Bạn đã thuê xe của chúng tôi?</h2>
            <p className="text-muted-foreground mx-auto mt-3 max-w-lg text-[15px] leading-relaxed">
              Gửi cảm nhận qua Zalo hoặc trang liên hệ - đánh giá của bạn giúp chúng tôi phục vụ tốt hơn và được
              hiển thị tại trang này.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              {s.zalo && <ArrowButton href={zaloLink(s.zalo)}>Gửi qua Zalo</ArrowButton>}
              <Link
                to="/lien-he"
                className="border-border hover:border-primary/60 hover:text-primary inline-flex items-center gap-2 rounded-xl border bg-white px-6 py-3 text-sm font-bold transition"
              >
                Trang liên hệ
              </Link>
            </div>
          </div>
        </Reveal>
      </SectionShell>
    </div>
  )
}
