import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as runtime from '../../lib/gsap'
import { startSmoothScroll } from './smoothScroll'

const { createLenis, lenis, ticker, update } = vi.hoisted(() => {
  const lenis = { on: vi.fn(), raf: vi.fn(), destroy: vi.fn() }

  return {
    lenis,
    createLenis: vi.fn(function Lenis() {
      return lenis
    }),
    ticker: {
      add: vi.fn<(callback: (seconds: number) => void) => void>(),
      remove: vi.fn(),
      lagSmoothing: vi.fn(),
    },
    update: vi.fn(),
  }
})

vi.mock('lenis', () => ({ default: createLenis }))
vi.mock('../../lib/gsap', () => ({
  gsap: { ticker },
  ScrollTrigger: { update },
}))

describe('smooth scrolling lifecycle', () => {
  beforeEach(() => vi.clearAllMocks())

  it('does not create a scroller after cleanup during the import', async () => {
    const stop = startSmoothScroll(runtime)
    stop()
    await vi.dynamicImportSettled()

    expect(createLenis).not.toHaveBeenCalled()
    expect(ticker.add).not.toHaveBeenCalled()
  })

  it('syncs an active scroller to GSAP and disconnects both on cleanup', async () => {
    const stop = startSmoothScroll(runtime)
    await vi.dynamicImportSettled()

    expect(createLenis).toHaveBeenCalledOnce()
    expect(lenis.on).toHaveBeenCalledWith('scroll', update)
    expect(ticker.lagSmoothing).toHaveBeenCalledWith(0)
    expect(ticker.add).toHaveBeenCalledOnce()

    const [tick] = ticker.add.mock.calls[0]
    tick(1.625)
    expect(lenis.raf).toHaveBeenCalledWith(1625)

    stop()
    expect(ticker.remove).toHaveBeenCalledExactlyOnceWith(tick)
    expect(ticker.lagSmoothing).toHaveBeenLastCalledWith(500, 33)
    expect(lenis.destroy).toHaveBeenCalledOnce()
  })
})
