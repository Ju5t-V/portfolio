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
    // Languages
    'Python',
    'PHP',
    'MQL5',
    'Dart',
    'TypeScript',
    'JavaScript',
    'Pine Script',
    // Frameworks
    'Laravel (Horizon, Reverb)',
    'Flutter',
    'Next.js/React',
    'Tailwind CSS',
    // Game and 3D
    'Unreal Engine 5 (Blueprints)',
    'Unity (XR)',
    'Blender',
    // Trading
    'MetaTrader 5 / MQL5 EAs',
    'Backtesting (backtesting.py, NautilusTrader)',
    'Alpaca API',
    // Cloud and infra
    'Microsoft Azure (AZ-104)',
    'Docker',
    'Redis',
    'GitHub Actions',
    // AI tooling
    'Claude Code',
    'Codex',
    'MCP',
    'Gemini API',
    'n8n',
  ],
  socials: [
    {
      id: 'email',
      label: 'Email',
      url: 'mailto:jerry.voonsz@gmail.com',
    },
    { id: 'github', label: 'GitHub', url: 'https://github.com/Ju5t-V' },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      url: '#',
      confirm: ['LinkedIn URL pending from V'],
    },
  ],
  confirm: ['show CGPA 3.65?'],
}

export const profile: Profile = profileSchema.parse(raw)
