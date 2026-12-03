'use client'

import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { compact, day, money } from './backtest-format'

type Point = { t: string; b: number }

type BacktestChartProps = {
  label: string
  points: readonly Point[]
  from: string
  to: string
  currency: string
}

const SPACE = 1000

function niceMax(max: number): { top: number; step: number } {
  const step = 10 ** Math.floor(Math.log10(max / 4))
  const nice = [1, 2, 2.5, 4, 5, 10].map((m) => m * step).find((s) => s * 4 >= max) ?? step * 10
  return { top: nice * 4, step: nice }
}

export function BacktestChart({ label, points, from, to, currency }: BacktestChartProps) {
  const [active, setActive] = useState<number | null>(null)
  const t0 = Date.parse(from)
  const span = Date.parse(to) - t0
  const { top, step } = niceMax(Math.max(...points.map((p) => p.b)))
  const xs = points.map((p) => ((Date.parse(p.t) - t0) / span) * SPACE)
  const ys = points.map((p) => SPACE - (p.b / top) * SPACE)
  const line = xs.map((x, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${ys[i].toFixed(1)}`).join('')
  const area = `${line}L${xs.at(-1)} ${SPACE}L${xs[0]} ${SPACE}Z`
  const yTicks = Array.from({ length: 5 }, (_, i) => i * step)
  const years = Array.from(
    { length: Number(to.slice(0, 4)) - Number(from.slice(0, 4)) + 1 },
    (_, i) => Number(from.slice(0, 4)) + i,
  )
  const last = points.length - 1
  const shown = active ?? last

  function nearest(event: PointerEvent<HTMLDivElement>) {
    const box = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - box.left) / box.width) * SPACE
    let best = 0
    xs.forEach((v, i) => {
      if (Math.abs(v - x) < Math.abs(xs[best] - x)) best = i
    })
    setActive(best)
  }

  function move(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, number> = {
      ArrowLeft: shown - 1,
      ArrowRight: shown + 1,
      Home: 0,
      End: last,
    }
    if (!(event.key in moves)) return
    event.preventDefault()
    setActive(Math.min(last, Math.max(0, moves[event.key])))
  }

  const value = money(points[shown].b, currency)
  const when =
    shown === 0 ? `Deposit, ${day(points[0].t)}` : `Week to ${day(points[shown].t)}`

  return (
    <div className="bt-chart">
      <div
        className="bt-plot"
        role="slider"
        tabIndex={0}
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={shown}
        aria-valuetext={`${value}, ${when}`}
        onPointerDown={nearest}
        onPointerMove={nearest}
        onPointerLeave={(event) => event.pointerType === 'mouse' && setActive(null)}
        onKeyDown={move}
        onBlur={() => setActive(null)}
      >
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${SPACE} ${SPACE}`}
          preserveAspectRatio="none"
        >
          {yTicks.map((v) => (
            <line key={v} x1="0" x2={SPACE} y1={SPACE - (v / top) * SPACE} y2={SPACE - (v / top) * SPACE} className="bt-grid" />
          ))}
          <path d={area} className="bt-area" />
          <path d={line} className="bt-line" />
          {active !== null && <line x1={xs[active]} x2={xs[active]} y1="0" y2={SPACE} className="bt-cross" />}
        </svg>
        {yTicks.map((v) => (
          <span key={v} className="bt-y" style={{ top: `${100 - (v / top) * 100}%` }} aria-hidden="true">
            {compact(v)}
          </span>
        ))}
        {years.map((y) => {
          const left = ((Date.parse(`${y}-01-01`) - t0) / span) * 100
          return left > 96 ? null : (
            <span key={y} className="bt-x" style={{ left: `${left}%` }} aria-hidden="true">
              {y}
            </span>
          )
        })}
        <span
          className="bt-dot"
          style={{ left: `${xs[shown] / 10}%`, top: `${ys[shown] / 10}%` }}
          aria-hidden="true"
        />
        <p
          className="bt-tip"
          data-side={xs[shown] > SPACE / 2 ? 'left' : 'right'}
          data-v={ys[shown] < SPACE / 2 ? 'below' : 'above'}
          style={{ left: `${xs[shown] / 10}%`, top: `${ys[shown] / 10}%` }}
          aria-hidden="true"
        >
          <strong>{value}</strong>
          <span>{when}</span>
        </p>
      </div>
    </div>
  )
}
