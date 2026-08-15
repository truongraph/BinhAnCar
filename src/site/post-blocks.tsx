import { Link } from 'react-router-dom'
import type { Block, BlockAlign, ImageSize } from '@/features/content/blocks'
import { cn } from '@/lib/utils'

/* Hiển thị thân bài dạng KHỐI ngoài website.
   Dùng chung lớp chữ .prose-bac cho từng khối để đồng bộ với bài cũ (HTML). */

const ALIGN: Record<BlockAlign, string> = { left: 'text-left', center: 'text-center', right: 'text-right' }
const IMG_MAX: Record<ImageSize, string> = { sm: 'max-w-[20rem]', md: 'max-w-[32rem]', lg: 'max-w-[46rem]', full: 'max-w-full' }
const SPACER: Record<'sm' | 'md' | 'lg', string> = { sm: 'h-4', md: 'h-8', lg: 'h-14' }

/** Đổi link YouTube/Vimeo thành link nhúng; link khác giữ nguyên. */
function embedUrl(url: string): string {
  const yt = /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([\w-]{6,})/.exec(url)
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`
  const vm = /vimeo\.com\/(\d+)/.exec(url)
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`
  return url
}

function One({ b }: { b: Block }) {
  switch (b.kind) {
    case 'heading': {
      const Tag = (`h${b.level}`) as 'h2' | 'h3' | 'h4'
      return <Tag className={cn(b.align && ALIGN[b.align])}>{b.text}</Tag>
    }

    case 'text':
      return <div className={cn(b.align && ALIGN[b.align])} dangerouslySetInnerHTML={{ __html: b.html }} />

    case 'image': {
      if (!b.url) return null
      const box = (
        <figure
          className={cn(
            IMG_MAX[b.size ?? 'full'],
            b.align === 'center' && 'mx-auto',
            b.align === 'right' && 'ml-auto',
          )}
        >
          <img src={b.url} alt={b.alt ?? ''} loading="lazy" decoding="async" className="w-full rounded-xl" />
          {b.caption && <figcaption className="text-muted-foreground mt-2 text-center text-sm">{b.caption}</figcaption>}
        </figure>
      )
      return box
    }

    case 'gallery': {
      const imgs = b.images.filter((i) => i.url)
      if (!imgs.length) return null
      return (
        <div className={cn('grid gap-3', b.cols === 2 ? 'grid-cols-2' : b.cols === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-2 sm:grid-cols-3')}>
          {imgs.map((im, i) => (
            <figure key={i}>
              <img src={im.url} alt={im.caption ?? ''} loading="lazy" decoding="async" className="aspect-[4/3] w-full rounded-xl object-cover" />
              {im.caption && <figcaption className="text-muted-foreground mt-1.5 text-center text-xs">{im.caption}</figcaption>}
            </figure>
          ))}
        </div>
      )
    }

    case 'list': {
      const items = b.items.filter(Boolean)
      if (!items.length) return null
      const Tag = b.ordered ? 'ol' : 'ul'
      return <Tag>{items.map((it, i) => <li key={i}>{it}</li>)}</Tag>
    }

    case 'quote':
      return (
        <blockquote>
          {b.text}
          {b.cite && <cite className="text-muted-foreground mt-1.5 block text-sm not-italic">— {b.cite}</cite>}
        </blockquote>
      )

    case 'table': {
      const [head, ...body] = b.rows
      const rows = b.header ? body : b.rows
      return (
        <div className="border-border/70 overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            {b.header && head && (
              <thead className="bg-secondary/50">
                <tr>{head.map((c, i) => <th key={i} className="px-4 py-3 text-left font-semibold">{c}</th>)}</tr>
              </thead>
            )}
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className={cn(i > 0 && 'border-border/60 border-t')}>
                  {r.map((c, j) => <td key={j} className="px-4 py-3 align-top">{c}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    }

    case 'button': {
      if (!b.text) return null
      // Dấu ! để đè kiểu chữ của .prose-bac a (màu xanh + gạch chân) -
      // không có nó thì chữ trắng trên nền navy sẽ biến mất.
      const cls = cn(
        'inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3 text-sm font-bold transition !no-underline',
        b.variant === 'outline'
          ? 'border-border hover:border-primary/60 !text-foreground border bg-white'
          : 'bg-primary hover:bg-primary-hover !text-white',
      )
      const inner = b.href.startsWith('/')
        ? <Link to={b.href} className={cls}>{b.text}</Link>
        : <a href={b.href} target="_blank" rel="noreferrer" className={cls}>{b.text}</a>
      return <div className={cn(b.align && ALIGN[b.align])}>{inner}</div>
    }

    case 'video': {
      if (!b.url) return null
      return (
        <figure>
          <div className="border-border overflow-hidden rounded-xl border">
            <iframe
              src={embedUrl(b.url)}
              title={b.caption || 'Video'}
              className="aspect-video w-full"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
          {b.caption && <figcaption className="text-muted-foreground mt-2 text-center text-sm">{b.caption}</figcaption>}
        </figure>
      )
    }

    case 'divider':
      return <hr className="border-border" />

    case 'spacer':
      return <div className={SPACER[b.size]} aria-hidden />

    case 'html':
      return <div dangerouslySetInnerHTML={{ __html: b.html }} />
  }
}

/**
 * Thân bài dạng khối.
 * Bọc chung .prose-bac để chữ, danh sách, trích dẫn ăn đúng kiểu của bài viết
 * (các quy tắc CSS viết theo dạng `.prose-bac h2`, `.prose-bac ul`…).
 */
export function PostBlocks({ blocks, className }: { blocks: Block[]; className?: string }) {
  return (
    <div className={cn('prose-bac space-y-4', className)}>
      {blocks.map((b) => <One key={b.id} b={b} />)}
    </div>
  )
}
