'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const sections = [
  ['Work', 'work'],
  ['AI', 'ai'],
  ['Timeline', 'timeline'],
  ['Contact', 'contact'],
] as const

export function SiteNav({ githubUrl }: { githubUrl?: string }) {
  const base = usePathname() === '/about' ? '' : '/about'

  return (
    <nav aria-label="Site" className="site-nav">
      <ul role="list">
        {sections.map(([label, id]) => (
          <li key={id}>
            <Link href={`${base}#${id}`}>{label}</Link>
          </li>
        ))}
        {githubUrl && (
          <li>
            <a href={githubUrl}>GitHub</a>
          </li>
        )}
      </ul>
    </nav>
  )
}
