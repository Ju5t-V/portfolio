import { runInNewContext } from 'node:vm'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { THEME_SCRIPT, toggleTheme } from './theme'

afterEach(() => vi.unstubAllGlobals())

function browser(storedTheme: string | null = null) {
  const dataset: { theme?: string } = {}
  const document = { documentElement: { dataset } }
  const localStorage = {
    getItem: vi.fn(() => storedTheme),
    setItem: vi.fn(),
  }
  const window = {
    localStorage,
    dispatchEvent: vi.fn(),
  }

  return { document, localStorage, window }
}

describe('pre-paint theme script', () => {
  it.each([
    ['light', 'light'],
    ['dark', 'dark'],
    [null, 'dark'],
    ['invalid', 'dark'],
  ])('applies stored preference %s as %s', (storedTheme, expected) => {
    const context = browser(storedTheme)

    runInNewContext(THEME_SCRIPT, context)

    expect(context.localStorage.getItem).toHaveBeenCalledWith('theme')
    expect(context.document.documentElement.dataset.theme).toBe(expected)
  })

  it('defaults to dark when storage is blocked', () => {
    const context = browser()
    context.localStorage.getItem.mockImplementation(() => {
      throw new DOMException('Storage blocked', 'SecurityError')
    })

    runInNewContext(THEME_SCRIPT, context)

    expect(context.document.documentElement.dataset.theme).toBe('dark')
  })
})

describe('theme toggle', () => {
  it('switches the visible theme and saves each change', () => {
    const context = browser()
    for (const [key, value] of Object.entries(context))
      vi.stubGlobal(key, value)

    toggleTheme()
    expect(context.document.documentElement.dataset.theme).toBe('light')
    expect(context.localStorage.setItem).toHaveBeenLastCalledWith(
      'theme',
      'light',
    )

    toggleTheme()
    expect(context.document.documentElement.dataset.theme).toBe('dark')
    expect(context.localStorage.setItem).toHaveBeenLastCalledWith(
      'theme',
      'dark',
    )
  })

  it('switches the visible theme when persistence is blocked', () => {
    const context = browser()
    context.localStorage.setItem.mockImplementation(() => {
      throw new DOMException('Storage blocked', 'SecurityError')
    })
    for (const [key, value] of Object.entries(context))
      vi.stubGlobal(key, value)

    toggleTheme()

    expect(context.document.documentElement.dataset.theme).toBe('light')
  })
})
