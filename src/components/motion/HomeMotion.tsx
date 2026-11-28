'use client'

import { useRef, type ReactNode } from 'react'
import { dur, ease } from '@/lib/motion'
import { fullMotion, motionMedia, motionPreference } from './media'
import { SpeedTrace, animateTrace } from './SpeedTrace'
import { startSmoothScroll } from './smoothScroll'
import { MotionProvider, useMotion, type MotionRuntime } from './useMotion'

function revealHeaders(
  gsap: MotionRuntime['gsap'],
  root: HTMLElement,
  reduce: boolean,
) {
  for (const header of root.querySelectorAll('.ui-section-header')) {
    const label = header.querySelector('.ui-sector > span')
    const rule = header.querySelector('.ui-sector-rule')
    if (!label || !rule) continue
    const scene = gsap.timeline({
      defaults: { duration: reduce ? dur.fast : dur.slow, ease: ease.out },
      scrollTrigger: { trigger: header, start: 'clamp(top 80%)' },
    })
    if (reduce) {
      scene.from([label, rule], { opacity: 0 })
    } else {
      scene.from(label, { x: -12, opacity: 0 })
      scene.from(rule, { scaleX: 0, transformOrigin: 'left center' }, 0)
    }
  }
}

export function HomeMotion({ children }: { children: ReactNode }) {
  return (
    <MotionProvider>
      <HomeScenes>{children}</HomeScenes>
    </MotionProvider>
  )
}

function HomeScenes({ children }: { children: ReactNode }) {
  const home = useRef<HTMLDivElement>(null)
  useMotion(home, (runtime, root) => {
    const { gsap, ScrollTrigger } = runtime
    const media = gsap.matchMedia()
    media.add(motionPreference, ({ conditions }) => {
      revealHeaders(gsap, root, !!conditions?.reduce)
    })
    media.add(motionMedia, ({ conditions }) => {
      if (conditions?.desktop && !conditions.reduce) animateTrace(runtime, root)
    })
    media.add(fullMotion, () => startSmoothScroll(runtime))

    let mounted = true
    void document.fonts.ready.then(() => {
      if (mounted) ScrollTrigger.refresh()
    })
    return () => {
      mounted = false
      media.revert()
    }
  })

  return (
    <div className="home" ref={home}>
      <SpeedTrace />
      {children}
    </div>
  )
}
