import { useEffect, useState } from 'react'

/** true khi màn hình nhỏ (mobile) - mặc định < 640px (breakpoint sm của Tailwind). */
export function useIsMobile(maxWidth = 639): boolean {
  const [mobile, setMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(`(max-width: ${maxWidth}px)`).matches,
  )
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${maxWidth}px)`)
    const on = () => setMobile(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [maxWidth])
  return mobile
}
