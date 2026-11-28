'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { TerminalPalette } from './TerminalPalette'

export function TerminalTrigger() {
  const trigger = useRef<HTMLButtonElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const loading = useRef(false)
  const [Palette, setPalette] = useState<typeof TerminalPalette | null>(null)
  const [failed, setFailed] = useState(false)

  const open = useCallback(async (origin: HTMLElement | null) => {
    if (loading.current || opener.current) return

    loading.current = true
    opener.current = origin ?? trigger.current
    setFailed(false)

    try {
      const { TerminalPalette } = await import('./TerminalPalette')
      if (opener.current) setPalette(() => TerminalPalette)
    } catch {
      if (opener.current) setFailed(true)
      opener.current = null
    } finally {
      loading.current = false
    }
  }, [])

  const close = useCallback(() => {
    setPalette(null)
    const origin = opener.current?.isConnected
      ? opener.current
      : trigger.current
    opener.current = null
    origin?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing) return
      if (event.key === 'Escape' && loading.current && opener.current) {
        event.preventDefault()
        close()
        return
      }
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return
      if (event.key !== '`' && event.key !== '/') return
      const target = event.composedPath()[0]
      if (!(target instanceof HTMLElement)) return
      if (target.isContentEditable || target.closest('input, textarea, select'))
        return
      if (opener.current) return

      event.preventDefault()
      void open(
        target === document.body || target === document.documentElement
          ? null
          : target,
      )
    }

    const button = trigger.current
    document.addEventListener('keydown', handleShortcut)
    button?.setAttribute('data-ready', 'true')

    return () => {
      document.removeEventListener('keydown', handleShortcut)
      button?.removeAttribute('data-ready')
    }
  }, [close, open])

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="theme-toggle ms-auto"
        aria-label=">_ Open terminal"
        aria-haspopup="dialog"
        aria-keyshortcuts="` /"
        onClick={(event) => void open(event.currentTarget)}
      >
        &gt;_
      </button>
      {failed && <span role="status">Terminal unavailable. Try again.</span>}
      {Palette && <Palette onClose={close} />}
    </>
  )
}
