import { useEffect, useState } from 'react'

/** true khi trang đang ở gần đỉnh (chưa cuộn / đã cuộn về đầu). */
export function useAtTop(threshold = 24): boolean {
  const [atTop, setAtTop] = useState(true)
  useEffect(() => {
    const onScroll = () => setAtTop(window.scrollY <= threshold)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [threshold])
  return atTop
}
