import type { MotionRuntime } from './useMotion'
import { dur } from '@/lib/motion'

// Each leg ends at its sector tick. Its scroll distance follows the real section.
const sectors = [
  { id: 'now', y: 28, path: 'M6 2 V10 L10 15 V28' },
  { id: 'work', y: 66, path: 'M10 28 V38 L4 47 V54 L10 60 V66' },
  { id: 'lab', y: 104, path: 'M10 66 V74 L6 78 V92 L10 98 V104' },
  { id: 'ai', y: 142, path: 'M10 104 V116 L3 123 V132 L10 138 V142' },
  { id: 'timeline', y: 180, path: 'M10 142 V150 L6 154 V168 L10 174 V180' },
]

export function SpeedTrace() {
  return (
    <svg className="home-trace" viewBox="0 0 36 188" aria-hidden="true">
      {sectors.map(({ id, y, path }, i) => (
        <g key={id} data-trace-sector={id}>
          <path className="home-trace-guide" d={path} />
          <path className="home-trace-leg" d={path} pathLength="1" />
          <path className="home-trace-tick" d={`M8 ${y} h7`} />
          <text x="18" y={y + 3}>
            S{i + 1}
          </text>
        </g>
      ))}
    </svg>
  )
}

export function animateTrace(
  { gsap, ScrollTrigger }: MotionRuntime,
  root: HTMLElement,
) {
  const trace = root.querySelector('.home-trace')
  if (!trace) return
  gsap.set(trace, { display: 'block' })
  sectors.forEach(({ id }, index) => {
    const sector = root.querySelector(`#${id}`)
    const previous = root.querySelector(`#${sectors[index - 1]?.id ?? 'hero'}`)
    const tick = trace.querySelector(`[data-trace-sector="${id}"]`)
    const leg = tick?.querySelector('.home-trace-leg')
    if (!sector || !previous || !tick || !leg) return

    gsap.fromTo(
      leg,
      { strokeDashoffset: 1 },
      {
        strokeDashoffset: 0,
        ease: 'none',
        scrollTrigger: {
          trigger: previous,
          start: 'clamp(top center)',
          endTrigger: sector,
          end: 'clamp(top center)',
          scrub: dur.slow,
        },
      },
    )
    ScrollTrigger.create({
      trigger: sector,
      start: 'top center',
      end: 'bottom center',
      toggleClass: { targets: tick, className: 'is-current' },
    })
  })
}
