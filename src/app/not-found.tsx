import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'DNF — Voon Shao Zhe',
  robots: { index: false },
  alternates: { canonical: null },
}

export default function NotFound() {
  return (
    <section
      aria-labelledby="dnf-title"
      className="grid gap-6 py-[var(--spacing-section)]"
    >
      <p className="font-mono text-[length:var(--text-label)] tracking-[var(--tracking-label)] text-[var(--color-red)] uppercase">
        404 — Session ended
      </p>
      <h1
        id="dnf-title"
        className="font-[family-name:var(--font-dot)] text-[length:var(--text-hero)] leading-none text-[var(--color-text)]"
      >
        DNF
      </h1>
      <p className="font-mono text-[length:var(--text-label)] tracking-[var(--tracking-label)] text-[var(--color-muted)] uppercase">
        Did Not Finish
      </p>
      <p className="max-w-[40ch] text-[var(--color-muted)]">
        This page is not on the timing sheet. The link may be wrong, or the lap
        was never run.
      </p>
      <div>
        <Link className="ui-button" data-variant="primary" href="/">
          Back to the pits
        </Link>
      </div>
    </section>
  )
}
