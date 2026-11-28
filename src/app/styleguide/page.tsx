import type { CSSProperties } from 'react'
import { notFound } from 'next/navigation'
import { Button } from '@/components/ui/Button'
import { Chip } from '@/components/ui/Chip'
import { LightStrip } from '@/components/ui/LightStrip'
import { NoSignal } from '@/components/ui/NoSignal'
import { PBMark } from '@/components/ui/PBMark'
import { ProjectCard } from '@/components/ui/ProjectCard'
import { Readout } from '@/components/ui/Readout'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { StatusChip } from '@/components/ui/StatusChip'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { projects } from '@/content/projects'
import type { Project } from '@/content/schema'
import { dur, ease, stagger } from '@/lib/motion'
import './styleguide.css'

const themes = [
  { id: 'dark', label: 'Dark' },
  { id: 'light', label: 'Light' },
] as const

type Theme = (typeof themes)[number]

const colors = [
  ['bg', '#0A0A0A', '#F2F2EE'],
  ['panel', '#141414', '#FFFFFF'],
  ['text', '#EDEDED', '#111111'],
  ['muted', '#8C8C8C', '#5C5C5C'],
  ['red', '#FF514B', '#B42324'],
  ['line', '16% text on bg', '16% text on bg'],
] as const

const spacing = [
  ['--spacing', '4 px base unit'],
  ['--spacing-gutter', '16–48 px page gutter'],
  ['--spacing-section', '48–112 px section spacing'],
  ['--container-wall', '1280 px grid maximum'],
] as const

const statuses = [
  'shipped',
  'in-progress',
  'design',
  'experiment',
] as const satisfies readonly Project['status'][]

function Palette({ theme }: { theme: Theme }) {
  return (
    <div>
      <h3 className="guide-group-title">Palette</h3>
      <dl className="guide-swatches">
        {colors.map(([name, dark, light]) => (
          <div key={name}>
            <dt className="guide-token-name">--color-{name}</dt>
            <dd>
              <span
                aria-hidden="true"
                className="guide-swatch"
                style={{ backgroundColor: `var(--color-${name})` }}
              />
              {theme.id === 'dark' ? dark : light}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function Typography() {
  return (
    <div>
      <h3 className="guide-group-title">Typography</h3>
      <dl className="guide-samples">
        <div>
          <dt>Archivo · --font-display · --text-hero (56–160 px)</dt>
          <dd className="guide-hero-sample">Voon</dd>
        </div>
        <div>
          <dt>Archivo · --text-section (32–56 px)</dt>
          <dd className="guide-section-sample">Selected work</dd>
        </div>
        <div>
          <dt>Doto · --font-dot</dt>
          <dd className="guide-dot-sample">S1 — NOW · 0123456789</dd>
        </div>
        <div>
          <dt>IBM Plex Sans · --font-sans · --text-body (16–18 px)</dt>
          <dd className="guide-body-sample">Infrastructure and cloud</dd>
        </div>
        <div>
          <dt>IBM Plex Mono · --font-mono · --text-label (11–13 px)</dt>
          <dd className="guide-label-sample">--tracking-label · 0.08em</dd>
        </div>
      </dl>
    </div>
  )
}

function Spacing() {
  return (
    <div>
      <h3 className="guide-group-title">Spacing</h3>
      <dl className="guide-samples">
        {spacing.map(([token, use]) => (
          <div key={token}>
            <dt>{token}</dt>
            <dd className="guide-ruler-label">
              <span
                aria-hidden="true"
                className="guide-ruler"
                style={
                  { '--guide-ruler-size': `var(${token})` } as CSSProperties
                }
              />
              {use}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function Motion() {
  const values = [
    ...Object.entries(dur).map(([key, value]) => [
      `--duration-${key}`,
      `${Math.round(value * 1000)} ms`,
    ]),
    ['--ease-out', 'cubic-bezier(0.16, 1, 0.3, 1)', ease.out],
    ['--ease-in-out', 'cubic-bezier(0.65, 0, 0.35, 1)', ease.inOut],
    ['--ease-snap', 'cubic-bezier(0.333333, 1.466667, 0.666667, 1)', ease.snap],
    ['--stagger-min', `${stagger.min} s`],
    ['--stagger-max', `${stagger.max} s`],
    ['--stagger-limit', `${stagger.limit} s total`],
  ]

  return (
    <div>
      <h3 className="guide-group-title">Motion</h3>
      <dl className="guide-motion">
        {values.map(([name, value, gsapEase]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              {value}
              {gsapEase && (
                <span className="guide-gsap-ease">{gsapEase} in GSAP</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function Primitives({ projectId }: { projectId: string }) {
  return (
    <div>
      <h3 className="guide-group-title">Primitives</h3>
      <div className="guide-primitives">
        <div className="guide-cluster">
          <Button href={`#${projectId}`}>View timing board</Button>
          <Button variant="secondary" href="/">
            Portfolio
          </Button>
          <Button variant="secondary" disabled>
            Media pending
          </Button>
        </div>
        <div className="guide-cluster">
          <Chip>TypeScript</Chip>
          {statuses.map((status) => (
            <StatusChip key={status} status={status} />
          ))}
          <PBMark />
        </div>
        <div className="guide-cluster">
          <Readout label="Sector" variant="dot">
            S1
          </Readout>
          <Readout label="Status" variant="mono">
            Ready
          </Readout>
        </div>
        <SectionHeader sector="S1 — NOW" as="h4" active>
          Now
        </SectionHeader>
        <NoSignal />
      </div>
    </div>
  )
}

function ThemePreview({ theme, project }: { theme: Theme; project?: Project }) {
  const projectId = `${theme.id}-timing-board`

  return (
    <section
      aria-labelledby={`${theme.id}-preview`}
      className="guide-preview"
      data-theme={theme.id}
    >
      <div className="guide-preview-heading">
        <h2 id={`${theme.id}-preview`}>{theme.label}</h2>
        <div className="guide-strips">
          <LightStrip active />
          <LightStrip />
        </div>
      </div>
      <div className="guide-cluster">
        <span className="guide-token-name">Page theme</span>
        <ThemeToggle />
      </div>
      <Palette theme={theme} />
      <Typography />
      <Spacing />
      <Motion />
      <Primitives projectId={projectId} />
      <div id={projectId} className="guide-timing-board">
        <h3 className="guide-group-title">Timing board</h3>
        {project && <ProjectCard project={project} active />}
      </div>
    </section>
  )
}

export default function StyleguidePage() {
  if (process.env.NODE_ENV === 'production') {
    notFound()
  }

  const project = projects.find(({ slug }) => slug === 'csv-import-engine')

  return (
    <div className="styleguide">
      <div className="guide-intro">
        <h1>Styleguide</h1>
        <nav aria-label="Theme previews">
          {themes.map(({ id, label }) => (
            <a key={id} href={`#${id}-preview`}>
              {label} preview
            </a>
          ))}
        </nav>
      </div>
      <div className="guide-previews">
        {themes.map((theme) => (
          <ThemePreview key={theme.id} theme={theme} project={project} />
        ))}
      </div>
    </div>
  )
}
