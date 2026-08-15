// @ts-nocheck  - File này chạy trên Deno (Supabase Edge), KHÔNG phải Node.
//
// Supabase Edge Function: send-booking-email
// Gửi email XÁC NHẬN đặt xe cho KHÁCH HÀNG (và thông báo cho quản trị) qua Gmail SMTP.
//
// Cấu hình SMTP lấy theo THỨ TỰ ưu tiên:
//   1) Bảng public.booking_email (đặt trong Admin → Cấu hình website → Email đặt xe).
//   2) Secrets môi trường (dự phòng): SMTP_HOST/PORT/USER/PASS, MAIL_FROM/MAIL_TO.
//
// Deploy:  supabase functions deploy send-booking-email --no-verify-jwt

import { SMTPClient } from 'https://deno.land/x/denomailer@1.6.0/mod.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

interface Payload {
  name: string
  phone: string
  email?: string
  car?: string
  start_at?: string
  end_at?: string
  pickup?: string
  delivery_address?: string
  note?: string
  total?: string
  company?: string
  primary?: string
  accent?: string
  test?: boolean
}

function mixHex(hex: string, target: [number, number, number], p: number): string {
  const h = (hex || '').replace('#', '')
  if (h.length < 6) return hex
  const n = parseInt(h, 16)
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255
  const m = (c: number, t: number) => Math.round(c * (1 - p) + t * p)
  const hx = (v: number) => v.toString(16).padStart(2, '0')
  return `#${hx(m(r, target[0]))}${hx(m(g, target[1]))}${hx(m(b, target[2]))}`
}

function ascii(s: string): string {
  return (s || '')
    .normalize('NFD')
    .replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .replace(/[^\x20-\x7E]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

const pickupLabel = (p?: string) => (p === 'delivery' ? 'Giao xe tận nơi (nội thành)' : 'Tự đến lấy xe')

function textBody(b: Payload, company: string, toCustomer: boolean): string {
  return [
    toCustomer
      ? `${company} - Đã nhận yêu cầu thuê xe của bạn`
      : `${company} - Yêu cầu thuê xe mới`,
    '',
    `Họ và tên: ${b.name}`,
    `Điện thoại: ${b.phone}`,
    b.email ? `Email: ${b.email}` : '',
    b.car ? `Xe muốn thuê: ${b.car}` : '',
    b.start_at ? `Nhận xe: ${b.start_at}` : '',
    b.end_at ? `Trả xe: ${b.end_at}` : '',
    `Hình thức: ${pickupLabel(b.pickup)}`,
    b.delivery_address ? `Địa chỉ giao xe: ${b.delivery_address}` : '',
    b.total ? `Tạm tính: ${b.total}` : '',
    b.note ? `Ghi chú: ${b.note}` : '',
  ].filter(Boolean).join('\n')
}

function html(b: Payload, company: string, primary: string, _accent: string, toCustomer: boolean) {
  const esc = (s: string) => (s || '').replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]!))
  const row = (_icon: string, label: string, val?: string, last = false) => val
    ? `<tr>
        <td style="padding:12px 0;border-bottom:${last ? '0' : '1px solid #edeef1'};width:150px;color:#6b7280;font-size:14px;vertical-align:top">${label}</td>
        <td style="padding:12px 0;border-bottom:${last ? '0' : '1px solid #edeef1'};color:#111827;font-size:14px;vertical-align:top">${esc(val)}</td>
      </tr>`
    : ''
  const title = toCustomer ? 'Đã nhận yêu cầu thuê xe' : 'Yêu cầu thuê xe mới'
  const lead = toCustomer
    ? 'Cảm ơn bạn! Chúng tôi đã nhận yêu cầu thuê xe của bạn và sẽ liên hệ xác nhận sớm nhất.'
    : 'Một khách hàng vừa gửi yêu cầu thuê xe qua website. Thông tin chi tiết:'
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#111827">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7">
    <tr><td align="center" style="padding:32px 16px">
      <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:560px;max-width:100%;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px">
        <tr><td style="padding:22px 30px;border-bottom:2px solid ${primary}">
          <div style="font-size:17px;font-weight:700;color:#111827">${esc(company)}</div>
          <div style="font-size:13px;color:#6b7280;margin-top:3px">${esc(title)}</div>
        </td></tr>
        <tr><td style="padding:24px 30px 6px;font-size:14px;color:#374151;line-height:1.6">${esc(lead)}</td></tr>
        <tr><td style="padding:6px 30px 26px">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">
            ${row('', 'Họ và tên', b.name)}
            ${row('', 'Điện thoại', b.phone)}
            ${row('', 'Email', b.email)}
            ${row('', 'Xe muốn thuê', b.car)}
            ${row('', 'Thời gian nhận', b.start_at)}
            ${row('', 'Thời gian trả', b.end_at)}
            ${row('', 'Hình thức', pickupLabel(b.pickup))}
            ${row('', 'Địa chỉ giao xe', b.delivery_address)}
            ${row('', 'Tạm tính', b.total)}
            ${row('', 'Ghi chú', b.note, true)}
          </table>
        </td></tr>
        <tr><td style="padding:16px 30px;border-top:1px solid #e5e7eb;font-size:12px;color:#9ca3af;line-height:1.6">
          Email tự động từ website ${esc(company)}.${toCustomer ? ' Vui lòng chờ nhân viên liên hệ xác nhận và báo giá chi tiết.' : ''}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body></html>`
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const b = (await req.json()) as Payload
    if (!b?.name || !b?.phone) return json({ error: 'Thiếu tên/điện thoại' }, 400)

    let host = Deno.env.get('SMTP_HOST') ?? 'smtp.gmail.com'
    let port = Number(Deno.env.get('SMTP_PORT') ?? '465')
    let user = Deno.env.get('SMTP_USER') ?? ''
    let pass = Deno.env.get('SMTP_PASS') ?? ''
    let from = Deno.env.get('MAIL_FROM') ?? ''
    let adminTo = Deno.env.get('MAIL_TO') ?? ''

    // Ưu tiên cấu hình trong DB (đọc bằng service_role, bỏ qua RLS)
    const url = Deno.env.get('SUPABASE_URL')
    const svc = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (url && svc) {
      const admin = createClient(url, svc)
      const { data } = await admin.from('booking_email').select('*').eq('id', 1).maybeSingle()
      if (data) {
        if (data.enabled === false) return json({ ok: false, skipped: 'disabled' })
        if (data.smtp_user && data.smtp_pass) {
          host = data.smtp_host || host
          port = data.smtp_port || port
          user = data.smtp_user
          pass = data.smtp_pass
          from = data.mail_from
            ? (String(data.mail_from).includes('@') ? data.mail_from : `${data.mail_from} <${data.smtp_user}>`)
            : data.smtp_user
          adminTo = data.mail_to || ''
        }
      }
    }

    if (!user || !pass) return json({ error: 'Chưa cấu hình SMTP (thiếu email/App Password).' }, 400)

    const company = b.company || 'Cho thuê xe'
    const primary = b.primary || '#062156'
    const accent = b.accent || '#C39245'

    const client = new SMTPClient({
      connection: { hostname: host, port, tls: port === 465, auth: { username: user, password: pass } },
    })

    // 1) Gửi xác nhận cho KHÁCH HÀNG (nếu có email)
    if (b.email && !b.test) {
      await client.send({
        from: from || user,
        to: b.email,
        subject: ascii(`[${company}] Da nhan yeu cau thue xe`),
        content: textBody(b, company, true),
        html: html(b, company, primary, accent, true),
      })
    }

    // 2) Gửi thông báo cho QUẢN TRỊ (nếu có mail_to). Email thử chỉ gửi cho admin.
    const notifyTo = adminTo || (b.test ? user : '')
    if (notifyTo) {
      await client.send({
        from: from || user,
        to: notifyTo,
        subject: ascii(`[${company}] ${b.test ? 'Email thu' : 'Yeu cau thue xe moi'}: ${b.name} - ${b.phone}`),
        content: textBody(b, company, false),
        html: html(b, company, primary, accent, false),
      })
    }

    await client.close()
    return json({ ok: true })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
})
