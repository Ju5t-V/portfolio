'use client'

import { useRef, type ReactNode } from 'react'
import { dur, ease } from '@/lib/motion'
import { motionPreference } from './media'
import { type MotionRuntime, useMotion } from './useMotion'
import '@/styles/section-motion.css'

function animateTimeline(
  gsap: MotionRuntime['gsap'],
  track: HTMLDivElement,
  line: HTMLSpanElement,
  reduce: boolean,
) {
  const dots = track.querySelectorAll<HTMLElement>('.home-timeline-dot')

  if (reduce) {
    gsap.from([line, ...dots], {
      opacity: 0.5,
      duration: dur.fast,
      ease: ease.out,
      scrollTrigger: { trigger: track, start: 'top 80%' },
    })
    return
  }

  gsap.from(line, {
    scaleY: 0,
    ease: 'none',
    scrollTrigger: {
      trigger: track,
      start: 'clamp(top 80%)',
      end: 'clamp(bottom 80%)',
      scrub: 0.5,
    },
  })

  dots.forEach((dot) => {
    gsap.from(dot, {
      scale: 0.9,
      opacity: 0,
      duration: dur.base,
      ease: ease.snap,
      scrollTrigger: { trigger: dot, start: 'top 72%' },
    })
  })
}

export function TimelineMotion({ children }: { children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null)
  const line = useRef<HTMLSpanElement>(null)

  useMotion(track, ({ gsap }, trackElement) => {
    const lineElement = line.current
    if (!lineElement) return
    const media = gsap.matchMedia()

    media.add(motionPreference, ({ conditions }) => {
      animateTimeline(
        gsap,
        trackElement,
        lineElement,
        Boolean(conditions?.reduce),
      )
    })
    return () => media.revert()
  })

  return (
    <div className="home-timeline-track" ref={track}>
      <ol className="home-timeline" role="list">
        {children}
      </ol>
      <span className="home-timeline-progress" aria-hidden="true" ref={line} />
    </div>
  )
}
