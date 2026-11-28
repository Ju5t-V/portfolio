import { profileSchema, type Profile } from './schema'

const raw: Profile = {
  name: 'Voon Shao Zhe',
  education: {
    institution: 'UTHM',
    degree: 'BSc Computer Science (Multimedia Computing)',
    stage: 'Final year',
  },
  internship: {
    company: 'Celestica',
    location: 'Kulim',
    department: 'IT department, Infrastructure IT (industrial training)',
    start: '2026-07-20',
    end: '2027-01-15',
  },
  certifications: ['Microsoft Azure Administrator (AZ-104)'],
  skills: [
    'Python',
    'MQL5',
    'UE5 Blueprints',
    'Unity',
    'Flutter',
    'Laravel/PHP',
    'TypeScript/React',
    'Azure',
    'AI tooling (Claude Code, Codex, MCP, n8n)',
  ],
  socials: [
    {
      id: 'email',
      label: 'Email',
      url: '#',
      confirm: ['email address pending from V'],
    },
    { id: 'github', label: 'GitHub', url: 'https://github.com/Ju5t-V' },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      url: '#',
      confirm: ['LinkedIn URL pending from V'],
    },
    { id: 'cv', label: 'CV', url: '#', confirm: ['CV PDF pending from V'] },
  ],
  confirm: ['show CGPA 3.65?', 'skills list'],
}

export const profile: Profile = profileSchema.parse(raw)
