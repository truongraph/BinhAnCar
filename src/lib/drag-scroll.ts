/**
 * KÉO CHUỘT ĐỂ TRƯỢT các dải ngang (banner phụ, dải xe, dải tin tức…).
 *
 * VÌ SAO CẦN: các dải này dùng `overflow-x: auto`. Trên điện thoại vuốt tay là
 * chạy, nhưng khi mở bằng TRÌNH DUYỆT MÁY TÍNH thì chuột không kéo được -
 * người xem tưởng dải bị đứng. Ở đây gắn một bộ xử lý chung ở cấp tài liệu:
 * bấm giữ chuột trên bất kỳ dải ngang nào rồi kéo là trượt.
 *
 * Cố ý KHÔNG đụng tới thao tác chạm (điện thoại vốn đã chạy) và không chặn
 * click bình thường - chỉ khi đã kéo quá 5px mới nuốt cú click đó để không lỡ
 * tay mở nhầm một thẻ xe.
 */

/** Tìm dải ngang gần nhất tính từ phần tử đang bấm. */
function findScroller(start: Element | null): HTMLElement | null {
  for (let n = start as HTMLElement | null; n && n !== document.body; n = n.parentElement) {
    const style = getComputedStyle(n)
    const scrollable = /(auto|scroll)/.test(style.overflowX)
    if (scrollable && n.scrollWidth > n.clientWidth + 4) return n
  }
  return null
}

/** Bấm vào những thứ này thì để yên, không coi là kéo. */
const IGNORE = 'input, textarea, select, button, [role="button"]'

export function initDragScroll(): () => void {
  let el: HTMLElement | null = null
  let startX = 0
  let startLeft = 0
  let moved = false

  const onPointerDown = (e: PointerEvent) => {
    // Chỉ chuột - chạm và bút để trình duyệt tự lo.
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    const target = e.target as HTMLElement
    if (target.closest(IGNORE)) return

    const scroller = findScroller(target)
    if (!scroller) return

    el = scroller
    startX = e.clientX
    startLeft = scroller.scrollLeft
    moved = false
  }

  const onPointerMove = (e: PointerEvent) => {
    if (!el) return
    const dx = e.clientX - startX
    if (!moved && Math.abs(dx) < 5) return
    if (!moved) {
      moved = true
      el.style.cursor = 'grabbing'
      el.style.userSelect = 'none'
    }
    el.scrollLeft = startLeft - dx
    e.preventDefault()
  }

  const stop = () => {
    if (!el) return
    el.style.cursor = ''
    el.style.userSelect = ''
    el = null
  }

  /* Ảnh và thẻ liên kết vốn tự "kéo thả" theo kiểu HTML - khi đó trình duyệt
     ngừng bắn pointermove nên dải đứng im. Đang kéo thì chặn luôn kéo-thả. */
  const onDragStart = (e: DragEvent) => {
    if (el) e.preventDefault()
  }

  // Đã kéo thì nuốt cú click ngay sau đó (tránh mở nhầm thẻ đang kéo qua).
  const onClick = (e: MouseEvent) => {
    if (!moved) return
    moved = false
    e.stopPropagation()
    e.preventDefault()
  }

  document.addEventListener('pointerdown', onPointerDown, { passive: true })
  document.addEventListener('pointermove', onPointerMove, { passive: false })
  document.addEventListener('pointerup', stop, { passive: true })
  document.addEventListener('pointercancel', stop, { passive: true })
  document.addEventListener('dragstart', onDragStart)
  document.addEventListener('click', onClick, true)

  return () => {
    document.removeEventListener('pointerdown', onPointerDown)
    document.removeEventListener('pointermove', onPointerMove)
    document.removeEventListener('pointerup', stop)
    document.removeEventListener('pointercancel', stop)
    document.removeEventListener('dragstart', onDragStart)
    document.removeEventListener('click', onClick, true)
  }
}
