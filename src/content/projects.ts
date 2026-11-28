import { projectSchema, type Project } from './schema'

const raw: Project[] = [
  {
    slug: 'coding-survival',
    title: 'Coding Survival',
    tagline:
      'Answer C programming questions in an in-game terminal to fight zombies.',
    status: 'shipped',
    period: '2025–early 2026',
    role: 'UTHM final year project',
    stack: ['Unreal Engine 5', 'Blueprints', 'Gemini API', 'VaRest'],
    problem:
      'A UE5 Blueprint survival game where you answer C programming questions in an in-game terminal to fight zombies. The Gemini API generates and grades questions in real time via VaRest.',
    built: [
      'Terminal input and command dispatcher',
      'AI question and grading pipeline',
      'Save/load architecture',
      'Zombie AI (PawnSensing)',
      'Rich-text HUD',
    ],
    results: [
      'SUS 77.67 (B+, n=30)',
      'Final-year report and a journal article written for AITCS',
    ],
    links: {},
    media: [
      { type: 'video', src: '', alt: 'Coding Survival gameplay clip' },
      {
        type: 'image',
        src: '',
        alt: 'Coding Survival in-game terminal screenshot',
      },
      { type: 'image', src: '', alt: 'Coding Survival CRT poster' },
    ],
    featured: true,
    personalBest: true,
    confirm: [
      'status: shipped? (not stated in handoff)',
      'media: gameplay clip, terminal screenshot and CRT poster pending from V',
    ],
  },
  {
    slug: 'csv-import-engine',
    title: 'CSV Import Engine',
    tagline: 'A Laravel CSV import built for the YoPrint assignment.',
    status: 'shipped',
    period: '2026',
    role: 'PM directing Claude and Codex agents',
    stack: ['Laravel', 'PHP', 'Horizon', 'Reverb', 'Docker'],
    problem:
      'YoPrint Laravel assignment: import large CSV files reliably, with live status.',
    built: [
      'Streaming import',
      'Chunked bulk upserts',
      'Resumable checkpoint',
      'Windows-1252 to UTF-8 repair',
      'Horizon + Reverb live status with polling fallback',
      '68 tests, CI on PHP 8.3/8.4',
    ],
    results: [
      '100k rows / ~97 MB imported in 6.6 s at a 38 MB memory peak (Docker on a Ryzen 5 7500F)',
      'Re-import gives 0 inserted, all updated',
    ],
    links: { repo: 'https://github.com/Ju5t-V/laravel-csv-import' },
    media: [
      { type: 'gif', src: '', alt: 'CSV Import Engine live import status' },
    ],
    featured: true,
    confirm: [
      'status: shipped? (not stated in handoff)',
      'media: GIF pending from V',
    ],
  },
  {
    slug: 'xauusd-breakout-systems',
    title: 'XAUUSD breakout systems',
    tagline: 'MQL5/MT5 breakout expert advisors for gold.',
    status: 'in-progress',
    period: '2026',
    role: 'Designed and backtested the EAs',
    stack: ['MQL5', 'MT5'],
    problem:
      'Donchian and previous-day high/low breakout EAs with ATR trailing, chandelier exits, fixed-fractional sizing, a daily-loss breaker, session gating and regime filters.',
    built: [
      'Donchian and previous-day high/low breakout EAs',
      'ATR trailing and chandelier exits',
      'Fixed-fractional sizing and a daily-loss breaker',
      'Session gating and regime filters',
      'Backtested every EA in the MT5 Strategy Tester',
      'Kept the strategies that failed in a rejected/ folder, for the record',
    ],
    results: [
      'Fixed a 10x position-oversizing bug caused by the broker misreporting tick value, using OrderCalcProfit()',
    ],
    links: { repo: 'https://github.com/Ju5t-V/mt5-expert-advisors' },
    media: [],
    featured: true,
    confirm: ['media: EA screenshot pending from V'],
  },
  {
    slug: 'ag03mk2-deck-toggle',
    title: 'AG03MK2 Deck Toggle',
    tagline:
      'One-button Mute and Reverb for a Yamaha AG03MK2 on Windows, from Stream Deck, Ulanzi or macro keys.',
    status: 'shipped',
    stack: [
      'Python 3.12',
      'mido',
      'python-rtmidi',
      'PyInstaller',
      'PowerShell',
      'Node.js',
    ],
    problem:
      'Toggle Mute and Reverb on channel 1 of a Yamaha AG03MK2 with a single key press, without AG Controller having to be open.',
    built: [
      'Toggle Mute and Toggle Reverb actions for Elgato Stream Deck and Ulanzi Studio',
      'A standalone Windows app with on, off and toggle commands for macro pads and hotkeys',
      'A small control window when the app opens without arguments',
      'A build script that produces the three downloads',
      'A GitHub release, built and published when a tag like v1.0.1 is pushed',
    ],
    results: [],
    links: { repo: 'https://github.com/Ju5t-V/ag03mk2-deck-toggle' },
    media: [
      { type: 'image', src: '', alt: 'AG03MK2 Deck Toggle on a Stream Deck' },
    ],
    featured: true,
    confirm: [
      'status: shipped? (not stated in the repo)',
      'year',
      'role',
      'media: screenshot pending from V',
    ],
  },
]

export const projects: readonly Project[] = raw.map((p) =>
  projectSchema.parse(p),
)
