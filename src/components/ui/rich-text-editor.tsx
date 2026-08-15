import { useCallback, useEffect, useRef, useState } from 'react'
import { EditorContent, useEditor, type Editor } from '@tiptap/react'
import { BubbleMenu } from '@tiptap/react/menus'
import { mergeAttributes } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import Image from '@tiptap/extension-image'
import Link from '@tiptap/extension-link'
import Placeholder from '@tiptap/extension-placeholder'
import Underline from '@tiptap/extension-underline'
import TextAlign from '@tiptap/extension-text-align'
import Highlight from '@tiptap/extension-highlight'
import Subscript from '@tiptap/extension-subscript'
import Superscript from '@tiptap/extension-superscript'
import { TableKit } from '@tiptap/extension-table'
import { BackgroundColor, Color, FontSize, TextStyle } from '@tiptap/extension-text-style'
import {
  AlignCenter, AlignJustify, AlignLeft, AlignRight, Bold, Code, Eraser, Highlighter, ImagePlus,
  Images, Italic, Link2, Link2Off, List, ListOrdered, Loader2, Maximize2, Minimize2, Minus,
  PaintBucket, Palette, Pencil, Quote, Redo2, Strikethrough, Subscript as SubIcon,
  Superscript as SupIcon, Table as TableIcon, Trash2, Underline as UnderlineIcon, Undo2,
} from 'lucide-react'
import { toast } from 'sonner'
import { MediaPickerDialog } from '@/admin/components/media-picker'
import { uploadMedia } from '@/features/content/api'
import { cn } from '@/lib/utils'

/* ============================================================
   ẢNH CHỈNH ĐƯỢC NGAY TRONG BÀI (giống WordPress)
   Ảnh mang thêm 2 thuộc tính: bề rộng và canh lề, ghi thẳng vào style
   nên lưu ra HTML là giữ nguyên, website hiển thị đúng như lúc soạn.
   ============================================================ */
const EditableImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (el) => (el as HTMLElement).style.width || null,
        renderHTML: () => ({}), // gộp vào style ở renderHTML bên dưới
      },
      align: {
        default: 'center',
        parseHTML: (el) => {
          const s = (el as HTMLElement).style
          if (s.marginLeft === 'auto' && s.marginRight === 'auto') return 'center'
          if (s.marginLeft === 'auto') return 'right'
          return 'left'
        },
        renderHTML: () => ({}),
      },
    }
  },
  renderHTML({ HTMLAttributes, node }) {
    const { width, align } = node.attrs as { width?: string; align?: string }
    const margin =
      align === 'center' ? 'margin-left:auto;margin-right:auto'
        : align === 'right' ? 'margin-left:auto;margin-right:0'
          : 'margin-left:0;margin-right:auto'
    const style = ['display:block', width ? `width:${width}` : '', margin].filter(Boolean).join(';')
    const { width: _w, align: _a, ...rest } = HTMLAttributes as Record<string, unknown>
    return ['img', mergeAttributes(rest, { style, class: 'rounded-xl' })]
  },
})

/** Màu chữ hay dùng - đủ dùng mà không cần bảng màu rườm rà. */
const TEXT_COLORS = [
  { name: 'Mặc định', value: '' },
  { name: 'Navy thương hiệu', value: '#011F52' },
  { name: 'Vàng đồng', value: '#C49D47' },
  { name: 'Đỏ', value: '#DC2626' },
  { name: 'Xanh lá', value: '#059669' },
  { name: 'Xanh dương', value: '#2563EB' },
  { name: 'Xám', value: '#64748B' },
]

/** Nút nhỏ trên thanh công cụ. */
function ToolBtn({
  onClick, active, disabled, title, children,
}: {
  onClick: () => void
  active?: boolean
  disabled?: boolean
  title: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={title}
      aria-pressed={active}
      className={cn(
        'text-muted-foreground grid h-8 w-8 shrink-0 place-items-center rounded-md transition-colors',
        'hover:bg-accent hover:text-foreground disabled:pointer-events-none disabled:opacity-40',
        active && 'bg-primary/10 text-primary',
      )}
    >
      {children}
    </button>
  )
}

function Divider() {
  return <span className="bg-border mx-1 h-5 w-px shrink-0" />
}

/** Chọn kiểu khối: đoạn văn / các cấp tiêu đề. */
function BlockSelect({ editor }: { editor: Editor }) {
  const current = ([1, 2, 3, 4] as const).find((l) => editor.isActive('heading', { level: l }))
  return (
    <select
      title="Kiểu chữ"
      value={current ? `h${current}` : 'p'}
      onChange={(e) => {
        const v = e.target.value
        if (v === 'p') editor.chain().focus().setParagraph().run()
        else editor.chain().focus().toggleHeading({ level: Number(v.slice(1)) as 1 | 2 | 3 | 4 }).run()
      }}
      className="border-input bg-card text-foreground h-8 shrink-0 rounded-md border px-2 text-xs font-semibold outline-none"
    >
      <option value="p">Đoạn văn</option>
      <option value="h1">Tiêu đề 1</option>
      <option value="h2">Tiêu đề 2</option>
      <option value="h3">Tiêu đề 3</option>
      <option value="h4">Tiêu đề 4</option>
    </select>
  )
}

/** Bảng màu chữ thu gọn. */
function ColorPicker({ editor, kind = 'text' }: { editor: Editor; kind?: 'text' | 'bg' }) {
  const [open, setOpen] = useState(false)
  const boxRef = useRef<HTMLDivElement>(null)

  // Bấm ra ngoài thì đóng bảng màu.
  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  const attr = kind === 'bg' ? 'backgroundColor' : 'color'
  const active = (editor.getAttributes('textStyle')[attr] as string | undefined) ?? ''

  return (
    <div ref={boxRef} className="relative shrink-0">
      <ToolBtn title={kind === 'bg' ? 'Màu nền chữ' : 'Màu chữ'} active={!!active} onClick={() => setOpen((v) => !v)}>
        <span className="relative grid place-items-center">
          {kind === 'bg' ? <PaintBucket className="h-4 w-4" /> : <Palette className="h-4 w-4" />}
          <span
            className="absolute -bottom-1.5 h-1 w-4 rounded-full"
            style={{ background: active || 'transparent' }}
          />
        </span>
      </ToolBtn>
      {open && (
        <div className="border-border bg-card absolute left-0 top-9 z-30 w-44 rounded-xl border p-1.5 shadow-lg">
          {TEXT_COLORS.map((c) => (
            <button
              key={c.name}
              type="button"
              onClick={() => {
                const ch = editor.chain().focus()
                if (kind === 'bg') c.value ? ch.setBackgroundColor(c.value).run() : ch.unsetBackgroundColor().run()
                else c.value ? ch.setColor(c.value).run() : ch.unsetColor().run()
                setOpen(false)
              }}
              className="hover:bg-accent flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium"
            >
              <span
                className="border-border size-4 shrink-0 rounded-full border"
                style={{ background: c.value || 'transparent' }}
              />
              {c.name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/** Chọn cỡ chữ - giống ô "Font size" của WordPress. */
function FontSizeSelect({ editor }: { editor: Editor }) {
  const cur = (editor.getAttributes('textStyle').fontSize as string | undefined) ?? ''
  return (
    <select
      title="Cỡ chữ"
      value={cur}
      onChange={(e) => {
        const v = e.target.value
        if (v) editor.chain().focus().setFontSize(v).run()
        else editor.chain().focus().unsetFontSize().run()
      }}
      className="border-input bg-card text-foreground h-8 shrink-0 rounded-md border px-1.5 text-xs font-semibold outline-none"
    >
      <option value="">Cỡ chữ</option>
      {['12px', '14px', '16px', '18px', '20px', '24px', '30px', '36px'].map((s2) => (
        <option key={s2} value={s2}>{s2.replace('px', '')}</option>
      ))}
    </select>
  )
}

/** Menu bảng: chèn bảng và các thao tác hàng/cột. */
function TableMenu({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState(false)
  const inTable = editor.isActive('table')
  const act = (fn: () => void) => { fn(); setOpen(false) }
  return (
    <div className="relative shrink-0">
      <ToolBtn title="Bảng" active={inTable} onClick={() => setOpen((v) => !v)}>
        <TableIcon className="h-4 w-4" />
      </ToolBtn>
      {open && (
        <>
          <button type="button" aria-label="Đóng" className="fixed inset-0 z-20 cursor-default" onClick={() => setOpen(false)} />
          <div className="border-border bg-card absolute left-0 top-9 z-30 w-56 rounded-xl border p-1.5 shadow-lg">
            <MenuRow onClick={() => act(() => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run())}>
              Chèn bảng 3×3
            </MenuRow>
            {inTable && (
              <>
                <MenuRow onClick={() => act(() => editor.chain().focus().addRowAfter().run())}>Thêm hàng bên dưới</MenuRow>
                <MenuRow onClick={() => act(() => editor.chain().focus().addColumnAfter().run())}>Thêm cột bên phải</MenuRow>
                <MenuRow onClick={() => act(() => editor.chain().focus().deleteRow().run())}>Xoá hàng</MenuRow>
                <MenuRow onClick={() => act(() => editor.chain().focus().deleteColumn().run())}>Xoá cột</MenuRow>
                <MenuRow onClick={() => act(() => editor.chain().focus().toggleHeaderRow().run())}>Bật/tắt hàng tiêu đề</MenuRow>
                <MenuRow onClick={() => act(() => editor.chain().focus().mergeOrSplit().run())}>Gộp / tách ô</MenuRow>
                <MenuRow danger onClick={() => act(() => editor.chain().focus().deleteTable().run())}>Xoá bảng</MenuRow>
              </>
            )}
          </div>
        </>
      )}
    </div>
  )
}

function MenuRow({ onClick, children, danger }: { onClick: () => void; children: React.ReactNode; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn('hover:bg-accent w-full rounded-lg px-2.5 py-1.5 text-left text-xs font-medium', danger && 'text-destructive')}
    >
      {children}
    </button>
  )
}

function Toolbar({ editor, full, onToggleFull }: { editor: Editor; full: boolean; onToggleFull: () => void }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [lib, setLib] = useState(false)

  const pickImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? [])
    e.target.value = ''
    if (!files.length) return
    setUploading(true)
    try {
      for (const file of files) {
        if (file.size > 8_000_000) { toast.error(`Ảnh "${file.name}" quá lớn (tối đa 8MB)`); continue }
        const url = await uploadMedia(file, 'posts')
        editor.chain().focus().setImage({ src: url }).run()
      }
    } catch (err) {
      toast.error('Tải ảnh thất bại: ' + ((err as { message?: string }).message ?? ''))
    } finally {
      setUploading(false)
    }
  }

  const setLink = () => {
    const prev = editor.getAttributes('link').href as string | undefined
    const url = window.prompt('Dán đường dẫn liên kết:', prev ?? 'https://')
    if (url === null) return
    if (url === '') { editor.chain().focus().extendMarkRange('link').unsetLink().run(); return }
    editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run()
  }

  return (
    <div className="border-border sticky top-0 z-20 flex flex-wrap items-center gap-0.5 rounded-t-md border-b bg-[#F6F7F7] p-1.5 shadow-sm">
      <ToolBtn title="Hoàn tác (Ctrl+Z)" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}>
        <Undo2 className="h-4 w-4" />
      </ToolBtn>
      <ToolBtn title="Làm lại (Ctrl+Y)" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}>
        <Redo2 className="h-4 w-4" />
      </ToolBtn>

      <Divider />

      <BlockSelect editor={editor} />

      <Divider />

      <ToolBtn title="Đậm (Ctrl+B)" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}>
        <Bold className="h-4 w-4" />
      </ToolBtn>
      <ToolBtn title="Nghiêng (Ctrl+I)" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}>
        <Italic className="h-4 w-4" />
      </ToolBtn>
      <ToolBtn title="Gạch chân (Ctrl+U)" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}>
        <UnderlineIcon className="h-4 w-4" />
      </ToolBtn>
      <ToolBtn title="Gạch ngang" active={editor.isActive('strike')} onClick={() => editor.chain().focus().toggleStrike().run()}>
        <Strikethrough className="h-4 w-4" />
      </ToolBtn>
      <ToolBtn title="Bôi nổi bật" active={editor.isActive('highlight')} onClick={() => editor.chain().focus().toggleHighlight().run()}>
        <Highlighter className="h-4 w-4" />
      </ToolBtn>
      <ColorPicker editor={editor} />
      <ColorPicker editor={editor} kind="bg" />
      <ToolBtn title="Chỉ số trên (x²)" active={editor.isActive('superscript')} onClick={() => editor.chain().focus().toggleSuperscript().run()}>
        <SupIcon className="h-4 w-4" />
      </ToolBtn>
      <ToolBtn title="Chỉ số dưới (H₂O)" active={editor.isActive('subscript')} onClick={() => editor.chain().focus().toggleSubscript().run()}>
        <SubIcon className="h-4 w-4" />
      </ToolBtn>
      <FontSizeSelect editor={editor} />

      <Divider />

      <ToolBtn title="Canh trái" active={editor.isActive({ textAlign: 'left' })} onClick={() => editor.chain().focus().setTextAlign('left').run()}>
        <AlignLeft className="h-4 w-4" />
      </ToolBtn>
      <ToolBtn title="Canh giữa" active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus().setTextAlign('center').run()}>
        <AlignCenter className="h-4 w-4" />
      </ToolBtn>
      <ToolBtn title="Canh phải" active={editor.isActive({ textAlign: 'right' })} onClick={() => editor.chain().focus().setTextAlign('right').run()}>
        <AlignRight className="h-4 w-4" />
      </ToolBtn>
      <ToolBtn title="Canh đều hai bên" active={editor.isActive({ textAlign: 'justify' })} onClick={() => editor.chain().focus().setTextAlign('justify').run()}>
        <AlignJustify className="h-4 w-4" />
      </ToolBtn>

      <Divider />

      <ToolBtn title="Danh sách chấm" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}>
        <List className="h-4 w-4" />
      </ToolBtn>
      <ToolBtn title="Danh sách số" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
        <ListOrdered className="h-4 w-4" />
      </ToolBtn>
      <ToolBtn title="Trích dẫn" active={editor.isActive('blockquote')} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
        <Quote className="h-4 w-4" />
      </ToolBtn>
      <ToolBtn title="Khối mã" active={editor.isActive('codeBlock')} onClick={() => editor.chain().focus().toggleCodeBlock().run()}>
        <Code className="h-4 w-4" />
      </ToolBtn>
      <ToolBtn title="Đường kẻ ngang" onClick={() => editor.chain().focus().setHorizontalRule().run()}>
        <Minus className="h-4 w-4" />
      </ToolBtn>
      <TableMenu editor={editor} />

      <Divider />

      <ToolBtn title="Chèn liên kết" active={editor.isActive('link')} onClick={setLink}>
        <Link2 className="h-4 w-4" />
      </ToolBtn>
      <ToolBtn title="Bỏ liên kết" disabled={!editor.isActive('link')} onClick={() => editor.chain().focus().unsetLink().run()}>
        <Link2Off className="h-4 w-4" />
      </ToolBtn>
      <ToolBtn title="Tải ảnh từ máy" disabled={uploading} onClick={() => fileRef.current?.click()}>
        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
      </ToolBtn>
      <ToolBtn title="Chèn ảnh từ Thư viện Media" onClick={() => setLib(true)}>
        <Images className="h-4 w-4" />
      </ToolBtn>
      <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={pickImage} />
      <MediaPickerDialog
        open={lib}
        onOpenChange={setLib}
        multiple
        onPick={(urls) => urls.forEach((url) => editor.chain().focus().setImage({ src: url }).run())}
      />

      <Divider />

      <ToolBtn
        title="Xoá định dạng vùng đang chọn"
        onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
      >
        <Eraser className="h-4 w-4" />
      </ToolBtn>
      <ToolBtn title={full ? 'Thu nhỏ' : 'Toàn màn hình'} onClick={() => onToggleFull()}>
        {full ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
      </ToolBtn>
    </div>
  )
}

/* ---------- Thanh nổi khi bấm vào ẢNH trong bài (giống WordPress) ---------- */
function ImageBubble({ editor }: { editor: Editor }) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [lib, setLib] = useState(false)
  const [busy, setBusy] = useState(false)

  const attrs = editor.getAttributes('image') as { width?: string; align?: string; alt?: string }
  const upd = (patch: Record<string, unknown>) => editor.chain().focus().updateAttributes('image', patch).run()

  const replace = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    try {
      upd({ src: await uploadMedia(file, 'posts') })
    } catch (err) {
      toast.error('Tải ảnh thất bại: ' + ((err as { message?: string }).message ?? ''))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <BubbleMenu
        editor={editor}
        shouldShow={({ editor: ed }) => ed.isActive('image')}
        className="border-border flex items-center gap-0.5 rounded-lg border bg-white px-1 py-1 shadow-lg"
      >
        {(['25%', '50%', '75%', ''] as const).map((w) => (
          <ToolBtn
            key={w || 'full'}
            title={w ? `Rộng ${w}` : 'Rộng hết khung'}
            active={(attrs.width ?? '') === w}
            onClick={() => upd({ width: w || null })}
          >
            <span className="text-[10px] font-bold">{w ? w.replace('%', '') : 'MAX'}</span>
          </ToolBtn>
        ))}
        <span className="bg-border mx-0.5 h-5 w-px" />
        <ToolBtn title="Canh trái" active={attrs.align === 'left'} onClick={() => upd({ align: 'left' })}><AlignLeft className="h-4 w-4" /></ToolBtn>
        <ToolBtn title="Canh giữa" active={attrs.align === 'center'} onClick={() => upd({ align: 'center' })}><AlignCenter className="h-4 w-4" /></ToolBtn>
        <ToolBtn title="Canh phải" active={attrs.align === 'right'} onClick={() => upd({ align: 'right' })}><AlignRight className="h-4 w-4" /></ToolBtn>
        <span className="bg-border mx-0.5 h-5 w-px" />
        <ToolBtn
          title="Sửa mô tả ảnh (alt)"
          onClick={() => {
            const v = window.prompt('Mô tả ảnh cho Google (alt):', attrs.alt ?? '')
            if (v !== null) upd({ alt: v })
          }}
        >
          <Pencil className="h-4 w-4" />
        </ToolBtn>
        <ToolBtn title="Đổi ảnh từ máy" disabled={busy} onClick={() => fileRef.current?.click()}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
        </ToolBtn>
        <ToolBtn title="Đổi ảnh từ thư viện" onClick={() => setLib(true)}><Images className="h-4 w-4" /></ToolBtn>
        <button
          type="button"
          title="Xoá ảnh"
          onClick={() => editor.chain().focus().deleteSelection().run()}
          className="text-destructive hover:bg-destructive/10 grid h-8 w-8 place-items-center rounded-md"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </BubbleMenu>

      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={replace} />
      <MediaPickerDialog open={lib} onOpenChange={setLib} multiple={false} onPick={(urls) => urls[0] && upd({ src: urls[0] })} />
    </>
  )
}

/**
 * Trình soạn thảo bài viết kiểu WordPress - thanh công cụ + vùng gõ WYSIWYG.
 * Giá trị vào/ra là HTML để lưu thẳng vào cột `posts.content`.
 */
export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Viết nội dung bài…',
  className,
}: {
  value: string
  onChange: (html: string) => void
  placeholder?: string
  className?: string
}) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3, 4] } }),
      Underline,
      TextStyle,
      Color,
      FontSize,
      BackgroundColor,
      Highlight,
      Subscript,
      Superscript,
      TableKit.configure({ table: { resizable: true } }),
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
      EditableImage.configure({ HTMLAttributes: { class: 'rounded-xl' } }),
      Link.configure({ openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noreferrer' } }),
      Placeholder.configure({ placeholder }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class: 'prose-editor min-h-[920px] w-full px-4 py-3 outline-none',
      },
    },
    onUpdate: ({ editor: ed }) => onChange(ed.getHTML()),
  })

  // Nạp lại nội dung khi mở bài khác (tránh ghi đè lúc người dùng đang gõ).
  const lastLoaded = useRef(value)
  useEffect(() => {
    if (!editor) return
    if (value === lastLoaded.current) return
    if (value === editor.getHTML()) return
    lastLoaded.current = value
    editor.commands.setContent(value, { emitUpdate: false })
  }, [value, editor])

  const focus = useCallback(() => editor?.chain().focus().run(), [editor])
  const [full, setFull] = useState(false)

  if (!editor) {
    return <div className="border-border bg-card h-[380px] animate-pulse rounded-md border" />
  }

  const text = editor.getText()
  const words = text.trim() ? text.trim().split(/\s+/).length : 0

  return (
    <div
      className={cn(
        'border-input bg-card rounded-md border shadow-sm',
        // Toàn màn hình: phủ kín cửa sổ để soạn bài dài cho thoải mái
        full && 'fixed inset-3 z-50 flex flex-col overflow-auto',
        className,
      )}
    >
      <Toolbar editor={editor} full={full} onToggleFull={() => setFull((v) => !v)} />
      <ImageBubble editor={editor} />
      <div onClick={focus} className="cursor-text">
        <EditorContent editor={editor} />
      </div>
      {/* Thanh trạng thái: đếm chữ như các trình soạn thảo chuyên nghiệp */}
      <div className="border-border text-muted-foreground bg-secondary/30 flex items-center justify-end gap-4 border-t px-3 py-1.5 text-[11px] font-medium">
        <span>{words} từ</span>
        <span>{text.length} ký tự</span>
      </div>
    </div>
  )
}
