import type { ReactNode } from 'react'

export function ConfirmBadge({ children }: { children?: ReactNode }) {
  return (
    <span className="work-confirm">
      <span className="work-confirm-tag">Confirm</span>
      {children}
    </span>
  )
}
