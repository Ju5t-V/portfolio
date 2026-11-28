import { dur, ease } from '@/lib/motion'
import type { MotionRuntime } from './useMotion'

export function animateResultMetrics(
  gsap: MotionRuntime['gsap'],
  row: HTMLElement,
) {
  const metrics = [...row.querySelectorAll<HTMLElement>('[data-count-value]')]
  if (!metrics.length) return

  const targets = metrics.flatMap((metric) => {
    const display = metric.querySelector<HTMLElement>('[data-count-display]')
    const value = metric.dataset.countValue

    return display && value
      ? [
          {
            metric,
            display,
            value: Number(value),
            decimals: value.split('.')[1]?.length ?? 0,
          },
        ]
      : []
  })
  if (!targets.length) return

  const counter = { progress: 0 }
  const reset = () => {
    for (const { metric, display } of targets) {
      delete metric.dataset.counting
      display.textContent = ''
    }
  }
  const replay = gsap.timeline({
    scrollTrigger: { trigger: targets[0].metric, start: 'top 80%' },
    onComplete: reset,
  })

  replay
    .to(counter, {
      progress: 1,
      duration: dur.slow + dur.fast,
      ease: ease.out,
      onStart: () => {
        for (const { metric } of targets) metric.dataset.counting = 'running'
      },
      onUpdate: () => {
        for (const { display, value, decimals } of targets) {
          display.textContent = (counter.progress * value).toFixed(decimals)
        }
      },
    })
    .call(() => {
      for (const { metric, display } of targets) {
        metric.dataset.counting = 'finished'
        display.textContent = metric.dataset.countValue?.slice(-1) ?? ''
      }
    })
    .to(
      targets.map(({ display }) => display),
      { opacity: 0, duration: dur.instant },
    )

  return reset
}
