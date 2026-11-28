'use client'

import { useSyncExternalStore } from 'react'
import { isLightTheme, subscribeToTheme, toggleTheme } from '@/lib/theme'

const serverSnapshot = () => false

export function ThemeToggle() {
  const selected = useSyncExternalStore(
    subscribeToTheme,
    isLightTheme,
    serverSnapshot,
  )

  return (
    <button
      type="button"
      className="theme-toggle"
      aria-pressed={selected}
      onClick={toggleTheme}
    >
      <span aria-hidden="true" className="theme-toggle-indicator" />
      Light theme
    </button>
  )
}
