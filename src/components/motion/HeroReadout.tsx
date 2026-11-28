'use client'

import { useEffect, useRef } from 'react'
import { dur, ease, stagger } from '@/lib/motion'
import { claimBoot } from './boot'
import { fullMotion } from './media'
import { type MotionRuntime, useMotion } from './useMotion'

const stages = [
  { text: 'INIT TELEMETRY…', duration: dur.fast },
  { text: 'LINK UTHM / CELESTICA … OK', duration: dur.fast },
  { text: 'READY', duration: dur.instant },
] as const
const bootLimit = 1_200
const skipEvents = ['keydown', 'pointerdown', 'hashchange'] as const

function playBoot(
  gsap: MotionRuntime['gsap'],
  typing: HTMLElement,
  now: HTMLElement,
  finish: () => void,
) {
  const sequence = gsap.timeline({ paused: true, onComplete: finish })
  sequence.set(now, { opacity: 0 }).set(typing, { opacity: 1 }, 0)

  for (const [index, { text, duration }] of stages.entries()) {
    const cursor = { length: 0 }
    sequence.to(
      cursor,
      {
        length: text.length,
        duration,
        ease: 'none',
        onUpdate: () => {
          typing.textContent = text.slice(0, Math.floor(cursor.length))
        },
      },
      index === 0 ? 0 : `+=${stagger.max}`,
    )
  }

  sequence
    .addLabel('ready', `+=${dur.instant}`)
    .to(
      typing,
      {
        clipPath: 'inset(0 100% 0 0)',
        duration: dur.fast,
        ease: ease.out,
      },
      'ready',
    )
    .to(
      now,
      {
        keyframes: [
          { opacity: 0.55, duration: dur.instant, ease: 'steps(1)' },
          { opacity: 1, duration: dur.fast, ease: 'steps(1)' },
        ],
        ease: 'none',
      },
      'ready',
    )

  return sequence.play(0)
}

export function HeroReadout({ children }: { children: string }) {
  const readout = useRef<HTMLSpanElement>(null)
  const typing = useRef<HTMLSpanElement>(null)
  const now = useRef<HTMLSpanElement>(null)
  const skipped = useRef(false)
  const finishBoot = useRef<(() => void) | null>(null)

  useEffect(() => {
    const listeners = new AbortController()
    const skip = () => {
      skipped.current = true
      finishBoot.current?.()
      listeners.abort()
    }
    for (const event of skipEvents) {
      window.addEventListener(event, skip, {
        capture: true,
        passive: true,
        signal: listeners.signal,
      })
    }
    return () => listeners.abort()
  }, [])

  useMotion(readout, ({ gsap }, group) => {
    const display = typing.current
    const detail = now.current
    if (!display || !detail || skipped.current) return
    const media = gsap.matchMedia()

    media.add(fullMotion, (context) => {
      let sequence: ReturnType<typeof gsap.timeline> | undefined
      let deadline: number | undefined

      const finish = () => {
        window.cancelAnimationFrame(frame)
        window.clearTimeout(deadline)
        finishBoot.current = null
        sequence?.revert()
        sequence = undefined
        display.textContent = ''
        delete group.dataset.heroBooting
      }

      const frame = window.requestAnimationFrame(() => {
        if (
          skipped.current ||
          navigator.userActivation?.hasBeenActive ||
          !claimBoot(window.location, () => window.sessionStorage)
        ) {
          finish()
          return
        }

        context.add(() => {
          group.dataset.heroBooting = ''
          sequence = playBoot(gsap, display, detail, finish)
          deadline = window.setTimeout(finish, bootLimit)
        })
      })

      finishBoot.current = finish
      return finish
    })

    return () => media.revert()
  })

  return (
    <span ref={readout} className="home-readout-copy">
      <span ref={now} data-hero-now>
        {children}
      </span>
      <span ref={typing} data-hero-boot aria-hidden="true" />
    </span>
  )
}
