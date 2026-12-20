'use client'

import Link from 'next/link'
import { memo, useRef, useState, type ReactNode } from 'react'
import { LightStrip } from '@/components/ui/LightStrip'
import { isRebuilt } from '@/lib/rebuild'
import { animateResultMetrics } from './CountUpAnimation'
import { fullMotion } from './media'
import { useMotion, type MotionRuntime } from './useMotion'

type BoardRow = {
  slug: string
  title: string
  body: ReactNode
  media: ReactNode
}

type RowProps = Pick<BoardRow, 'slug' | 'body'> & {
  active: boolean
  index: number
  onFocusChange: (index: number | null) => void
  onHoverChange: (index: number | null) => void
}

const TimingRow = memo(function TimingRow({
  active,
  body,
  index,
  slug,
  onFocusChange,
  onHoverChange,
}: RowProps) {
  const href = `/work/${slug}`
  const RowLink = isRebuilt(href) ? 'a' : Link

  return (
    <li
      onPointerEnter={(event) => {
        if (
          event.pointerType !== 'touch' &&
          matchMedia('(hover: hover) and (pointer: fine)').matches
        ) {
          onHoverChange(index)
        }
      }}
      onPointerLeave={() => onHoverChange(null)}
    >
      <RowLink
        className="ui-project-row home-work-link"
        href={href}
        onFocus={() => onFocusChange(index)}
        onBlur={() => onFocusChange(null)}
      >
        <LightStrip active={active} />
        {body}
      </RowLink>
    </li>
  )
})

function watchBoardCentre(
  ScrollTrigger: MotionRuntime['ScrollTrigger'],
  list: HTMLOListElement,
  rows: HTMLElement[],
  setCentre: (index: number) => void,
) {
  let rowStarts: number[] = []
  let viewportMidpoint = 0
  let current = -1
  const update = (trigger: InstanceType<MotionRuntime['ScrollTrigger']>) => {
    const centre = trigger.scroll() + viewportMidpoint
    const next = Math.max(
      0,
      rowStarts.findLastIndex((top) => top <= centre),
    )
    if (current === next) return
    current = next
    setCentre(next)
  }

  ScrollTrigger.create({
    trigger: list,
    start: 'top center',
    end: 'bottom center',
    onRefresh: (trigger) => {
      const scroll = trigger.scroll()
      rowStarts = rows.map((row) => row.getBoundingClientRect().top + scroll)
      viewportMidpoint = document.documentElement.clientHeight / 2
      update(trigger)
    },
    onUpdate: update,
  })
}

export function TimingBoard({ rows }: { rows: BoardRow[] }) {
  const list = useRef<HTMLOListElement>(null)
  const [centre, setCentre] = useState(0)
  const [focused, setFocused] = useState<number | null>(null)
  const [hovered, setHovered] = useState<number | null>(null)
  const active = focused ?? hovered ?? centre
  const project = rows[active]

  useMotion(list, ({ gsap, ScrollTrigger }, element) => {
    const items = [...element.querySelectorAll<HTMLElement>(':scope > li')]
    if (!items.length) return
    watchBoardCentre(ScrollTrigger, element, items, setCentre)

    const media = gsap.matchMedia()
    media.add(fullMotion, () => {
      const resets = items.map((item) => animateResultMetrics(gsap, item))
      return () => resets.forEach((reset) => reset?.())
    })
    return () => media.revert()
  })

  return (
    <div className="home-board">
      <ol ref={list} className="home-work-list" role="list">
        {rows.map(({ slug, body }, index) => (
          <TimingRow
            key={slug}
            slug={slug}
            body={body}
            index={index}
            active={active === index}
            onFocusChange={setFocused}
            onHoverChange={setHovered}
          />
        ))}
      </ol>
      {project && (
        <figure className="home-media" aria-hidden="true" inert>
          {project.media}
          <figcaption>{project.title}</figcaption>
        </figure>
      )}
    </div>
  )
}
