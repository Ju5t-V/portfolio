import { projectSchema, type Project } from './schema'

const raw: Project[] = [
  {
    slug: 'coding-survival',
    title: 'Coding Survival',
    tagline:
      'Answer C programming questions in an in-game terminal to fight zombies.',
    status: 'shipped',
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
    results: ['SUS 77.67 (B+, n=30)', 'Report and journal article for AITCS'],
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
      'publication wording (report + journal article for AITCS)',
      'status: shipped? (not stated in handoff)',
      'year',
      'media: gameplay clip, terminal screenshot and CRT poster pending from V',
    ],
  },
  {
    slug: 'csv-import-engine',
    title: 'CSV Import Engine',
    tagline: 'A Laravel CSV import built for the YoPrint assignment.',
    status: 'shipped',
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
      'year',
      'media: GIF pending from V',
    ],
  },
  {
    slug: 'xauusd-breakout-systems',
    title: 'XAUUSD breakout systems',
    tagline: 'MQL5/MT5 breakout expert advisors for gold.',
    status: 'shipped',
    stack: ['MQL5', 'MT5'],
    problem:
      'Donchian and previous-day high/low breakout EAs with ATR trailing, chandelier exits, fixed-fractional sizing, a daily-loss breaker, session gating and regime filters.',
    built: [
      'Donchian and previous-day high/low breakout EAs',
      'ATR trailing and chandelier exits',
      'Fixed-fractional sizing and a daily-loss breaker',
      'Session gating and regime filters',
    ],
    results: [
      'Fixed a 10x position-oversizing bug caused by the broker misreporting tick value, using OrderCalcProfit()',
    ],
    links: {},
    media: [],
    featured: true,
    confirm: [
      'no performance figures; frame as engineering',
      'status: shipped? (not stated in handoff)',
      'year',
      'role',
      'media: EA screenshot pending from V',
    ],
  },
  {
    slug: 'assetto-corsa-telemetry-rl',
    title: 'Assetto Corsa telemetry + RL agent',
    tagline: 'Shared-memory telemetry and a SAC agent spec.',
    status: 'design',
    stack: ['Python'],
    problem:
      'Shared-memory telemetry via Windows memory-mapped files, with tyre-temperature spreads for camber analysis, and a full SAC agent spec.',
    built: [], // unconfirmed: see confirm flag
    results: [
      'Full SAC agent spec v2.1: TD-error prioritized replay, async learner, meta-adaptation controller, gated six-phase plan',
    ],
    links: {},
    media: [],
    featured: true,
    confirm: [
      'which parts are built',
      'year',
      'role',
      'media: telemetry screenshot pending from V',
    ],
  },
  {
    slug: 'trading-survival-agent',
    title: 'Trading Survival Agent',
    tagline: 'An LLM agent that must trade to stay alive.',
    status: 'experiment',
    stack: ['LLM agent', 'MT5'],
    problem:
      'The agent must trade to stay alive: it dies at zero balance or if it stops trading, pays monthly upkeep, writes its own survival rules and reads raw OHLC from MT5.',
    built: [], // design rules only; implementation unconfirmed
    results: ['Plan: historical replay on another market, then live.'],
    links: {},
    media: [],
    featured: true,
    confirm: ['which parts are implemented', 'year', 'role'],
  },
]

export const projects: readonly Project[] = raw.map((p) =>
  projectSchema.parse(p),
)
