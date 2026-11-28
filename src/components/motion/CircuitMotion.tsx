'use client'

import { useRef, type ReactNode } from 'react'
import { dur, ease } from '@/lib/motion'
import { motionPreference } from './media'
import { type MotionRuntime, useMotion } from './useMotion'
import '@/styles/section-motion.css'

function measureConnectors(
  connectors: NodeListOf<SVGSVGElement>,
  track: HTMLElement,
) {
  const origin = track.getBoundingClientRect()
  return Array.from(connectors, (connector) => {
    const transform = connector.getScreenCTM()
    const pointAt = (x: number) => {
      if (!transform) return { x: 0, y: 0 }
      const point = new DOMPoint(x, 6).matrixTransform(transform)
      return { x: point.x - origin.left, y: point.y - origin.top }
    }
    return { start: pointAt(0), end: pointAt(30) }
  })
}

function animateCircuit(
  gsap: MotionRuntime['gsap'],
  track: HTMLDivElement,
  packet: HTMLSpanElement,
  reduce: boolean,
) {
  const connectors = track.querySelectorAll<SVGSVGElement>('.home-connector')
  if (connectors.length === 0) return

  const scrollTrigger = {
    trigger: track,
    start: 'top 80%',
    invalidateOnRefresh: true,
  }

  if (reduce) {
    gsap.from(connectors, {
      opacity: 0.5,
      duration: dur.fast,
      ease: ease.out,
      scrollTrigger,
    })
    return
  }

  let points = measureConnectors(connectors, track)
  const sequence = gsap.timeline({
    scrollTrigger: {
      ...scrollTrigger,
      onRefreshInit: () => {
        points = measureConnectors(connectors, track)
      },
    },
    defaults: { ease: 'none' },
  })
  gsap.set(connectors, { clipPath: 'inset(0 100% 0 0)' })

  connectors.forEach((connector, index) => {
    const start = {
      x: () => points[index].start.x,
      y: () => points[index].start.y,
    }

    if (index === 0) sequence.set(packet, { ...start, opacity: 1 })
    else sequence.to(packet, { ...start, duration: dur.instant })

    sequence
      .to(connector, {
        clipPath: 'inset(0 0% 0 0)',
        clearProps: 'clipPath',
        duration: dur.slow,
      })
      .to(
        packet,
        {
          x: () => points[index].end.x,
          y: () => points[index].end.y,
          duration: dur.slow,
        },
        '<',
      )
  })
  sequence.to(packet, { opacity: 0, duration: dur.instant })
}

export function CircuitMotion({ children }: { children: ReactNode }) {
  const track = useRef<HTMLDivElement>(null)
  const packet = useRef<HTMLSpanElement>(null)

  useMotion(track, ({ gsap }, trackElement) => {
    const packetElement = packet.current
    if (!packetElement) return
    const media = gsap.matchMedia()

    media.add(
      { ...motionPreference, horizontal: '(min-width: 48rem)' },
      ({ conditions }) => {
        animateCircuit(
          gsap,
          trackElement,
          packetElement,
          Boolean(conditions?.reduce),
        )
      },
    )
    return () => media.revert()
  })

  return (
    <div className="home-circuit-track" ref={track}>
      <ol className="home-circuit" role="list">
        {children}
      </ol>
      <span className="home-circuit-packet" aria-hidden="true" ref={packet} />
    </div>
  )
}
