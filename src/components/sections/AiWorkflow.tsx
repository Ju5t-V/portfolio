import { CircuitMotion } from '@/components/motion/CircuitMotion'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { s4Links } from '@/content/s4-links'

const steps = [
  { label: 'Claude PM', evidence: 'Requirement:' },
  { label: 'Codex agents + sub-agents', evidence: 'Build:' },
  { label: 'Review', evidence: 'README:' },
  { label: 'Tests', evidence: 'Test:' },
]

const principles = [
  {
    text: 'AI writes, I verify: tests and review before merge.',
    evidence: 'Verify:',
  },
  {
    text: 'Cross-review: Claude reviews Codex’s work, Codex reviews Claude’s.',
    evidence: 'Cross-review:',
  },
  {
    text: 'Nothing invented ships: a confirm gate blocks unverified content.',
    evidence: 'Gate:',
  },
]

function CircuitConnector() {
  return (
    <svg className="home-connector" viewBox="0 0 32 12" aria-hidden="true">
      <path
        d="M0 6h30m-5-5 5 5-5 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
    </svg>
  )
}

export function AiWorkflow() {
  return (
    <section id="ai" className="home-section" aria-labelledby="ai-title">
      <SectionHeader sector="S4 — How I build with AI" id="ai-title">
        How I build with AI
      </SectionHeader>
      <CircuitMotion>
        {steps.map(({ label, evidence }, index) => {
          const link = s4Links.find(
            (link) => link.verified && link.label.startsWith(evidence),
          )

          return (
            <li key={label}>
              <div className="home-node">
                {link ? (
                  <a
                    href={link.url}
                    title={link.label}
                    aria-label={`${label} — ${link.label}`}
                  >
                    {label}
                  </a>
                ) : (
                  label
                )}
              </div>
              {index < steps.length - 1 && <CircuitConnector />}
            </li>
          )
        })}
      </CircuitMotion>
      <ul className="home-grid home-principles" role="list">
        {principles.map(({ text, evidence }) => {
          const link = s4Links.find(
            (link) => link.verified && link.label.startsWith(evidence),
          )

          return (
            <li key={evidence}>
              {text}{' '}
              {link && (
                <a className="home-proof" href={link.url} title={link.label}>
                  {new URL(link.url).pathname.split('/').pop()}
                </a>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
