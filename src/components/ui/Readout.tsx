import type { ReactNode } from 'react'

type ReadoutProps = {
  label: string
  children: ReactNode
  variant?: 'dot' | 'mono'
}

export function Readout({ label, children, variant = 'dot' }: ReadoutProps) {
  return (
    <dl className="ui-readout" data-variant={variant}>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </dl>
  )
}
