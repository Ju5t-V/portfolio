import type { Metadata } from 'next'
import Link from 'next/link'
import { PersonJsonLd } from '@/components/seo/PersonJsonLd'
import { TerminalTrigger } from '@/components/terminal/TerminalTrigger'
import { SiteNav } from '@/components/ui/SiteNav'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { profile } from '@/content/profile'
import { SITE_URL } from '@/lib/site'
import { THEME_SCRIPT } from '@/lib/theme'
import { fontVariables } from './fonts'
import './globals.css'

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: 'Voon Shao Zhe — Pit Wall',
  description: 'Voon Shao Zhe’s software engineering portfolio.',
  alternates: { canonical: '/' },
}

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      data-theme="dark"
      data-scroll-behavior="smooth"
      className={fontVariables}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <PersonJsonLd />
      </head>
      <body>
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <div className="wall-frame">
          <div className="wall-grid">
            <header className="site-bar">
              <Link className="site-name" href="/">
                Pit Wall
              </Link>
              <SiteNav
                githubUrl={
                  profile.socials.find(({ id }) => id === 'github')?.url
                }
              />
              <TerminalTrigger />
              <ThemeToggle />
            </header>
            <main className="wall-content" id="main-content" tabIndex={-1}>
              {children}
            </main>
          </div>
        </div>
      </body>
    </html>
  )
}
