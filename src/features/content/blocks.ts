/* ============================================================
   MÔ HÌNH KHỐI CHO THÂN BÀI VIẾT
   Thân bài không còn là một chuỗi HTML dài mà là DANH SÁCH KHỐI:
   mỗi đoạn văn, ảnh, danh sách… là một khối riêng, kéo thả đổi thứ tự,
   bấm vào khối nào thì chỉnh riêng khối đó.

   Lưu ở cột `posts.blocks` (jsonb). Cột `content` (HTML) vẫn giữ để các
   bài cũ hiển thị được và làm bản chụp HTML cho SEO.
   ============================================================ */

export type BlockAlign = 'left' | 'center' | 'right'
export type ImageSize = 'sm' | 'md' | 'lg' | 'full'

export type Block =
  | { id: string; kind: 'heading'; text: string; level: 2 | 3 | 4; align?: BlockAlign }
  | { id: string; kind: 'text'; html: string; align?: BlockAlign }
  | { id: string; kind: 'image'; url: string; alt?: string; caption?: string; size?: ImageSize; align?: BlockAlign }
  | { id: string; kind: 'gallery'; images: { url: string; caption?: string }[]; cols?: 2 | 3 | 4 }
  | { id: string; kind: 'list'; items: string[]; ordered?: boolean }
  | { id: string; kind: 'quote'; text: string; cite?: string }
  | { id: string; kind: 'table'; rows: string[][]; header?: boolean }
  | { id: string; kind: 'button'; text: string; href: string; variant?: 'primary' | 'outline'; align?: BlockAlign }
  | { id: string; kind: 'video'; url: string; caption?: string }
  | { id: string; kind: 'divider' }
  | { id: string; kind: 'spacer'; size: 'sm' | 'md' | 'lg' }
  | { id: string; kind: 'html'; html: string }

export type BlockKind = Block['kind']

export const rid = () => Math.random().toString(36).slice(2, 10)

/** Khối mới với giá trị mặc định hợp lý. */
export function makeBlock(kind: BlockKind): Block {
  const id = rid()
  switch (kind) {
    case 'heading': return { id, kind, text: '', level: 2 }
    case 'text': return { id, kind, html: '' }
    case 'image': return { id, kind, url: '', alt: '', caption: '', size: 'full', align: 'center' }
    case 'gallery': return { id, kind, images: [], cols: 3 }
    case 'list': return { id, kind, items: [''], ordered: false }
    case 'quote': return { id, kind, text: '', cite: '' }
    case 'table': return { id, kind, rows: [['Cột 1', 'Cột 2'], ['', '']], header: true }
    case 'button': return { id, kind, text: 'Liên hệ tư vấn', href: '/lien-he', variant: 'primary', align: 'left' }
    case 'video': return { id, kind, url: '', caption: '' }
    case 'divider': return { id, kind }
    case 'spacer': return { id, kind, size: 'md' }
    case 'html': return { id, kind, html: '' }
  }
}

/** Nhãn tiếng Việt của từng loại khối. */
export const BLOCK_LABEL: Record<BlockKind, string> = {
  heading: 'Tiêu đề',
  text: 'Đoạn văn',
  image: 'Ảnh',
  gallery: 'Bộ ảnh',
  list: 'Danh sách',
  quote: 'Trích dẫn',
  table: 'Bảng',
  button: 'Nút bấm',
  video: 'Video',
  divider: 'Đường kẻ',
  spacer: 'Khoảng trắng',
  html: 'HTML tự nhập',
}

/* ==================== ĐỔI QUA LẠI VỚI HTML ==================== */

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

const alignStyle = (a?: BlockAlign) => (a && a !== 'left' ? ` style="text-align:${a}"` : '')

const IMG_W: Record<ImageSize, string> = { sm: '320px', md: '520px', lg: '760px', full: '100%' }

/** Bản chụp HTML của danh sách khối - dùng cho SEO, chia sẻ và bài cũ. */
export function blocksToHtml(blocks: Block[]): string {
  return blocks.map((b) => {
    switch (b.kind) {
      case 'heading': return `<h${b.level}${alignStyle(b.align)}>${esc(b.text)}</h${b.level}>`
      case 'text': return `<div${alignStyle(b.align)}>${b.html}</div>`
      case 'image': {
        if (!b.url) return ''
        const img = `<img src="${b.url}" alt="${esc(b.alt ?? '')}" style="max-width:${IMG_W[b.size ?? 'full']}" />`
        return b.caption ? `<figure>${img}<figcaption>${esc(b.caption)}</figcaption></figure>` : img
      }
      case 'gallery':
        return b.images.filter((i) => i.url).map((i) => `<img src="${i.url}" alt="${esc(i.caption ?? '')}" />`).join('')
      case 'list': {
        const tag = b.ordered ? 'ol' : 'ul'
        return `<${tag}>${b.items.filter(Boolean).map((i) => `<li>${esc(i)}</li>`).join('')}</${tag}>`
      }
      case 'quote':
        return `<blockquote>${esc(b.text)}${b.cite ? `<cite>${esc(b.cite)}</cite>` : ''}</blockquote>`
      case 'table': {
        const [head, ...body] = b.rows
        const th = b.header && head ? `<thead><tr>${head.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>` : ''
        const rows = (b.header ? body : b.rows).map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')
        return `<table>${th}<tbody>${rows}</tbody></table>`
      }
      case 'button': return `<p${alignStyle(b.align)}><a href="${b.href}">${esc(b.text)}</a></p>`
      case 'video': return b.url ? `<p><a href="${b.url}">${esc(b.caption || b.url)}</a></p>` : ''
      case 'divider': return '<hr />'
      case 'spacer': return ''
      case 'html': return b.html
    }
  }).filter(Boolean).join('\n')
}

/**
 * Đọc HTML của bài cũ thành danh sách khối.
 * Chạy trong trình duyệt (dùng DOMParser) - chỉ gọi khi người dùng bấm chuyển đổi.
 */
export function htmlToBlocks(html: string): Block[] {
  if (!html.trim()) return []
  const doc = new DOMParser().parseFromString(`<div id="root">${html}</div>`, 'text/html')
  const root = doc.getElementById('root')
  if (!root) return []
  const out: Block[] = []

  const pushText = (el: Element) => {
    const inner = el.innerHTML.trim()
    if (inner) out.push({ id: rid(), kind: 'text', html: inner })
  }

  const walk = (el: Element) => {
    for (const node of Array.from(el.children)) {
      const tag = node.tagName.toLowerCase()
      if (/^h[1-6]$/.test(tag)) {
        const lv = Number(tag[1])
        out.push({ id: rid(), kind: 'heading', text: node.textContent?.trim() ?? '', level: (lv <= 2 ? 2 : lv >= 4 ? 4 : 3) })
      } else if (tag === 'img') {
        out.push({ id: rid(), kind: 'image', url: node.getAttribute('src') ?? '', alt: node.getAttribute('alt') ?? '', size: 'full', align: 'center' })
      } else if (tag === 'figure') {
        const img = node.querySelector('img')
        if (img) {
          out.push({
            id: rid(), kind: 'image', url: img.getAttribute('src') ?? '', alt: img.getAttribute('alt') ?? '',
            caption: node.querySelector('figcaption')?.textContent?.trim() ?? '', size: 'full', align: 'center',
          })
        }
      } else if (tag === 'ul' || tag === 'ol') {
        const items = Array.from(node.querySelectorAll(':scope > li')).map((li) => li.textContent?.trim() ?? '').filter(Boolean)
        if (items.length) out.push({ id: rid(), kind: 'list', items, ordered: tag === 'ol' })
      } else if (tag === 'blockquote') {
        out.push({ id: rid(), kind: 'quote', text: node.textContent?.trim() ?? '', cite: '' })
      } else if (tag === 'hr') {
        out.push({ id: rid(), kind: 'divider' })
      } else if (tag === 'table') {
        const rows = Array.from(node.querySelectorAll('tr')).map((tr) =>
          Array.from(tr.querySelectorAll('th,td')).map((c) => c.textContent?.trim() ?? ''))
        if (rows.length) out.push({ id: rid(), kind: 'table', rows, header: !!node.querySelector('th') })
      } else if (tag === 'p' || tag === 'div') {
        // Đoạn chỉ chứa ảnh → tách thành khối ảnh cho chỉnh được
        const onlyImg = node.children.length === 1 && node.children[0].tagName.toLowerCase() === 'img' && !node.textContent?.trim()
        if (onlyImg) walk(node)
        else if (node.querySelector('img, ul, ol, table, blockquote, h1, h2, h3, h4')) walk(node)
        else pushText(node)
      } else {
        pushText(node)
      }
    }
  }
  walk(root)
  return out
}
