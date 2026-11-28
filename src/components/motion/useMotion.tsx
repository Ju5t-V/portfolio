'use client'

import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'

export type MotionRuntime = Pick<
  typeof import('@/lib/gsap'),
  'gsap' | 'ScrollTrigger'
>

const MotionContext = createContext<MotionRuntime | null>(null)

export function MotionProvider({ children }: { children: ReactNode }) {
  const [runtime, setRuntime] = useState<MotionRuntime | null>(null)

  useEffect(() => {
    let mounted = true
    const load = () => {
      void import('@/lib/gsap').then(
        (engine) => {
          if (mounted) setRuntime(engine)
        },
        () => {
          /* The server-rendered page works without motion. */
        },
      )
    }
    const cancel = scheduleWhenIdle(load)
    return () => {
      mounted = false
      cancel()
    }
  }, [])

  return (
    <MotionContext.Provider value={runtime}>{children}</MotionContext.Provider>
  )
}

function scheduleWhenIdle(load: () => void) {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(load, { timeout: 1000 })
    return () => window.cancelIdleCallback(id)
  }
  const id = window.setTimeout(load, 0)
  return () => window.clearTimeout(id)
}

export function useMotion<T extends Element>(
  scope: RefObject<T | null>,
  setup: (runtime: MotionRuntime, element: T) => void | (() => void),
) {
  const runtime = useContext(MotionContext)
  const start = useEffectEvent(setup)
  useEffect(() => {
    const element = scope.current
    if (!runtime || !element) return
    const context = runtime.gsap.context(() => start(runtime, element), element)
    return () => context.revert()
  }, [runtime, scope])
}
