import { SectionHeader } from '@/components/ui/SectionHeader'
import { profile } from '@/content/profile'

export function Now() {
  return (
    <section id="now" className="home-section" aria-labelledby="now-title">
      <SectionHeader sector="S1 — Now" id="now-title">
        Now
      </SectionHeader>
      <ul className="home-grid home-focus" role="list">
        <li>
          <h3>AI-assisted software development</h3>
        </li>
        <li>
          <h3>Infrastructure &amp; cloud</h3>
          {profile.certifications.map((certification) => (
            <p key={certification}>{certification}</p>
          ))}
        </li>
        <li>
          <h3>Game &amp; interactive systems</h3>
        </li>
      </ul>
    </section>
  )
}
