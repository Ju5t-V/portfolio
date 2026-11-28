import type { ReactNode } from 'react'

type SectionHeaderProps = {
  sector: string
  children: ReactNode
  active?: boolean
  id?: string
  as?: 'h2' | 'h3' | 'h4'
}

export function SectionHeader({
  sector,
  children,
  active = false,
  id,
  as: Heading = 'h2',
}: SectionHeaderProps) {
  return (
    <header className="ui-section-header">
      <div className="ui-sector" data-active={active}>
        <span>{sector}</span>
        <span className="ui-sector-rule" aria-hidden="true" />
      </div>
      <Heading className="ui-section-title" id={id}>
        {children}
      </Heading>
    </header>
  )
}
