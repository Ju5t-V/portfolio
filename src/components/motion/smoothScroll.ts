import type { MotionRuntime } from './useMotion'

const DEFAULT_LAG_THRESHOLD_MS = 500
const DEFAULT_ADJUSTED_LAG_MS = 33

export function startSmoothScroll({ gsap, ScrollTrigger }: MotionRuntime) {
  let cancelled = false
  let disconnect: (() => void) | undefined

  void import('lenis').then(
    ({ default: Lenis }) => {
      if (cancelled) return

      const lenis = new Lenis({ autoRaf: false })
      const tick = (seconds: number) => lenis.raf(seconds * 1000)
      lenis.on('scroll', ScrollTrigger.update)
      gsap.ticker.lagSmoothing(0)
      gsap.ticker.add(tick)
      disconnect = () => {
        gsap.ticker.remove(tick)
        gsap.ticker.lagSmoothing(
          DEFAULT_LAG_THRESHOLD_MS,
          DEFAULT_ADJUSTED_LAG_MS,
        )
        lenis.destroy()
      }
    },
    () => {
      // Native scrolling stays available if this optional chunk fails to load.
    },
  )

  return () => {
    cancelled = true
    disconnect?.()
  }
}
