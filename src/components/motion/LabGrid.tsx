'use client'

import { useRef, type ReactNode } from 'react'
import { dur, ease, stagger } from '@/lib/motion'
import { motionPreference } from './media'
import { useMotion } from './useMotion'

export function LabGrid({ children }: { children: ReactNode }) {
  const list = useRef<HTMLUListElement>(null)
  useMotion(list, ({ gsap, ScrollTrigger }, element) => {
    const cards = Array.from(element.children)
    if (!cards.length) return
    const media = gsap.matchMedia()
    media.add(motionPreference, (context) => {
      const reduce = context.conditions?.reduce
      gsap.set(cards, reduce ? { opacity: 0 } : { y: 16, opacity: 0 })
      ScrollTrigger.batch(cards, {
        start: 'clamp(top 90%)',
        once: true,
        onEnter: (batch) =>
          context.add(() =>
            gsap.to(batch, {
              opacity: 1,
              ...(reduce ? {} : { y: 0 }),
              duration: reduce ? dur.fast : dur.base,
              ease: ease.out,
              stagger: reduce
                ? 0
                : {
                    amount: Math.min((batch.length - 1) * 0.05, stagger.limit),
                  },
              clearProps: 'opacity,transform',
            }),
          ),
      })
    })
    return () => media.revert()
  })

  return (
    <ul className="home-grid" role="list" ref={list}>
      {children}
    </ul>
  )
}
