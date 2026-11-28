import type { ReactNode } from 'react'

export function ConfirmNote({ children }: { children?: ReactNode }) {
  return (
    <span className="home-confirm">
      <span className="home-flag">Confirm</span>
      {children && <> {children}</>}
    </span>
  )
}
