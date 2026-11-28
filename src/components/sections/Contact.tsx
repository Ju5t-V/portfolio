import { Button } from '@/components/ui/Button'
import { SectionHeader } from '@/components/ui/SectionHeader'
import { profile } from '@/content/profile'
import { ConfirmNote } from './ConfirmNote'
import { CopyEmail } from './CopyEmail'

export function Contact() {
  return (
    <section
      id="contact"
      className="home-section"
      aria-labelledby="contact-title"
    >
      <SectionHeader sector="Contact" id="contact-title">
        Contact
      </SectionHeader>
      <ul className="home-contact" role="list">
        {profile.socials.map(({ id, label, url, confirm }) => {
          const isEmail = id === 'email'
          const address = isEmail
            ? /^mailto:([^?\s]+@[^?\s]+)$/i.exec(url)?.[1]
            : undefined
          const href = isEmail
            ? address
              ? url
              : undefined
            : url === '#'
              ? undefined
              : url

          return (
            <li key={id}>
              <div className="home-actions">
                {href ? (
                  <Button
                    href={href}
                    variant={isEmail ? 'primary' : 'secondary'}
                  >
                    {address ?? label}
                  </Button>
                ) : (
                  <Button variant="secondary" disabled>
                    {label}
                  </Button>
                )}
                {isEmail && <CopyEmail address={address} />}
              </div>
              {confirm?.map((note) => (
                <ConfirmNote key={note}>{note}</ConfirmNote>
              ))}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
