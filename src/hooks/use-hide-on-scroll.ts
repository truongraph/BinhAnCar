import { useEffect, useState } from 'react'

/**
 * true khi nên ẩn thanh trên cùng: cuộn XUỐNG thì ẩn, cuộn LÊN thì hiện,
 * luôn hiện khi gần đỉnh trang. Dùng requestAnimationFrame để mượt, không giật.
 */
export function useHideOnScroll(topThreshold = 80, delta = 6): boolean {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    let last = window.scrollY
    let ticking = false
    const update = () => {
      const y = window.scrollY
      if (y <= topThreshold) setHidden(false)
      else if (Math.abs(y - last) > delta) setHidden(y > last)
      last = y
      ticking = false
    }
    const onScroll = () => {
      if (!ticking) {
        ticking = true
        requestAnimationFrame(update)
      }
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [topThreshold, delta])
  return hidden
}
