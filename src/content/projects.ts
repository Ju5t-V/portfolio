import { projectSchema, type Project } from './schema'

const raw: Project[] = [
  {
    slug: 'coding-survival',
    title: 'Coding Survival',
    tagline:
      'Answer C programming questions in an in-game terminal to survive skeleton attacks.',
    status: 'shipped',
    period: '2025–early 2026',
    role: 'UTHM final year project',
    stack: ['Unreal Engine 5', 'Blueprints', 'Gemini API', 'VaRest'],
    problem:
      'A UE5 Blueprint survival game where you answer C programming questions in an in-game terminal to survive skeleton attacks. The Gemini API generates and grades questions in real time via VaRest.',
    built: [
      'Terminal with command history and commands such as generateQuestion and submitAnswer',
      'AI question and grading pipeline',
      'Notepad that autosaves your answer',
      'Session and per-question save files',
      'Review page of submitted answers',
    ],
    results: [
      'SUS 77.67 (B+, n=30)',
      'Final-year report and a journal article written for AITCS',
    ],
    links: {},
    media: [
      {
        type: 'image',
        src: '/work/coding-survival/question-terminal.webp',
        alt: 'A generated C question with constraints, a hint and starter code in the in-game notepad, beside the command terminal.',
      },
    ],
    featured: true,
    personalBest: true,
  },
  {
    slug: 'csv-import-engine',
    title: 'CSV Import Engine',
    tagline: 'A Laravel CSV import built for the YoPrint assignment.',
    status: 'shipped',
    period: '2026',
    role: 'Directed a Claude PM, which ran Codex and Claude workers',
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
      {
        type: 'image',
        src: '/work/csv-import-engine/import-results.webp',
        alt: 'Two completed imports of the same 96.6 MB file: the first inserted 97,011 rows, the re-import inserted 0 and updated 98,970, each in about 7 s.',
      },
    ],
    featured: true,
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
    media: [
      {
        type: 'image',
        src: '/work/xauusd-breakout-systems/backtest-report.webp',
        alt: 'The Strategy Tester report of GoldBreakoutEA v1.41 on XAUUSD from January 2020 to November 2026: net profit, profit factor, maximum equity drawdown, trade count and the weekly balance curve.',
      },
    ],
    featured: true,
  },
  {
    slug: 'onebar-gold-ea',
    title: 'OneBarGold EA',
    tagline:
      'An MQL5 gold EA built to open and close every trade inside one daily candle.',
    status: 'experiment',
    period: '2026',
    role: 'Designed and backtested the EA',
    stack: ['MQL5', 'MT5', 'Python'],
    problem:
      'Trade gold one daily candle at a time, after a sweep showed plain open-to-close holds cannot pay the spread.',
    built: [
      'Previous-day-high breakout with an ATR-scaled trailing stop, set to close before midnight',
      'Lot sizing from OrderCalcProfit() and a recovery mode',
      'Strategy Tester ablations of every part',
      'A fresh holdout period to choose the final configuration',
    ],
    results: [],
    links: { repo: 'https://github.com/Ju5t-V/mt5-expert-advisors' },
    media: [
      {
        type: 'image',
        src: '/work/onebar-gold-ea/results.webp',
        alt: 'The Strategy Tester report of OneBarGoldEA v1.21 on XAUUSD from January 2015 to July 2026: net profit, profit factor, maximum equity drawdown, trade count and the weekly balance curve.',
      },
    ],
    featured: true,
  },
  {
    slug: 'crypto-momentum',
    title: 'Crypto cross-sectional momentum',
    tagline:
      'Long the strong coins, short the weak ones: a backtest whose profit was mostly a timing error.',
    status: 'experiment',
    period: '2026',
    role: 'Solo project',
    stack: ['Python', 'NumPy', 'pandas', 'Pine Script'],
    problem:
      'Find a crypto strategy that survives honest checks. This market-neutral momentum rule on Bybit perpetuals did not: its first backtest used prices it could not have known yet.',
    built: [
      'A Pine indicator that ranks the coin on the chart',
      'Python backtests with costs and real perp funding',
      'A permutation test and a deflated Sharpe check',
      'A daily scanner that prints the basket and its weights',
    ],
    results: [],
    links: { repo: 'https://github.com/Ju5t-V/momorider-indicator' },
    media: [
      {
        type: 'image',
        src: '/work/crypto-momentum/results.webp',
        alt: 'The five start days of the corrected crypto momentum backtest with their returns, beside the words "It cannot be told apart from zero" and "Backtests are not a promise of future results."',
      },
    ],
    featured: true,
  },
  {
    slug: 'qqq-opening-range-breakout',
    title: 'QQQ opening range breakout',
    tagline:
      'An opening range breakout on QQQ, tuned on one period and judged on a held-out one.',
    status: 'experiment',
    period: '2026',
    role: 'Solo project',
    stack: ['Python', 'pandas', 'Alpaca API'],
    problem:
      'Does an opening range breakout on QQQ hold up on data it was not tuned on?',
    built: [
      'A minute-bar backtester with one trade per day at most, none held overnight',
      'A parameter sweep with a held-out test period',
      'A live runner for an Alpaca paper account with a pattern day trader guard',
    ],
    results: [],
    links: {},
    media: [
      {
        type: 'image',
        src: '/work/qqq-opening-range-breakout/results.webp',
        alt: 'The strategy beside holding QQQ in both periods: holding QQQ made more, and the strategy fell far less, shown as return bars up and drawdown bars down, with a note that backtests are not a promise of future results.',
      },
    ],
    featured: true,
  },
  {
    slug: 'fibonacci-bos-indicator',
    title: 'Fibonacci BOS Fast',
    tagline:
      'An MT5 indicator that marks a break of structure and draws a Fibonacci zone with alerts, reworked from 523 - MDC v1.12, then tested.',
    status: 'experiment',
    period: '2026',
    role: 'Reworked an existing MT5 indicator and tested it',
    stack: ['MQL5', 'MT5', 'Python'],
    problem:
      'Mark a break of structure, draw the Fibonacci entry zone and alert on touch, targets and stop, without placing orders.',
    built: [
      'Reworked 523 - MDC v1.12 into v2.02: ATR filters, a structural stop and a quote-side alert monitor',
      'Optional inputs, off by default, and a panel line stating the test result',
      'Tests on five timeframes from M1 to H1: no edge found',
    ],
    results: [],
    links: {},
    media: [
      {
        type: 'image',
        src: '/work/fibonacci-bos-indicator/results.webp',
        alt: 'The Fibonacci zone against a random walk on each timeframe from M1 to H1: every 95% range includes zero. The tests showed no edge.',
      },
    ],
    featured: true,
  },
  {
    slug: 'ag03mk2-deck-toggle',
    title: 'AG03MK2 Deck Toggle',
    tagline:
      'One-button Mute and Reverb for a Yamaha AG03MK2 on Windows, from Stream Deck, Ulanzi or macro keys.',
    status: 'shipped',
    period: '2026',
    role: 'Solo project',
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
    media: [],
    featured: true,
  },
  {
    slug: 'pkr-uhf2w-radio',
    title: 'PKR-UHF2W kart radio',
    tagline:
      'An open-source 0.5 W UHF FM radio for go-karting: a pocket handheld in the pits, a helmet harness in the kart.',
    status: 'in-progress',
    period: '2026',
    role: 'Directed a Claude PM, which ran Codex and Claude workers',
    stack: ['XIAO ESP32-C3', 'PlatformIO', 'C++', 'Python', 'three.js'],
    problem:
      'Build a go-karting UHF radio from the PKR-UHF2W Rev 2.4 spec sheet, at 0.5 W only, open source, with room for a phone app, GPS lap timing and team features later.',
    built: [
      'A v1 architecture that wires the two most dangerous spec rules into hardware',
      'Firmware logic for the transmit permit, button ladder, band lock and SA818 commands, tested on a PC',
      'RF calculations that found errors in the spec sheet’s line impedance and low-pass filter',
      'A project website with an interactive 3D board, signal paths and live layout rule checks',
    ],
    results: [],
    links: { demo: 'https://pkr-uhf2w.vercel.app' },
    media: [
      {
        type: 'embed',
        src: 'https://pkr-uhf2w.vercel.app/?embed',
        alt: 'Live 3D model of the PKR-UHF2W board from its website, slowly orbiting while the parts lift off the board and settle back. Drag to turn it.',
      },
    ],
    featured: true,
  },
  {
    slug: 'blender-product-video',
    title: 'Blender product video',
    tagline:
      'One product photo in, a 15 to 17 second vertical video out, built in Blender from a node graph.',
    status: 'in-progress',
    period: '2026',
    role: 'Directed a Claude PM, which ran Claude workers, with Codex workers early on',
    stack: ['Blender', 'Python', 'TripoSR', 'ffmpeg'],
    problem:
      'Turn one product photo into a short product video without modelling by hand: a photo goes in, and a finished 1080x1920 H.264 video of 15 to 17 s comes out.',
    built: [
      'A node graph from product photos to export, saved as one JSON file',
      'A 3D model from the photo with TripoSR, rebuilt into a clean body',
      'Nine shot types, with EEVEE previews and Cycles finals',
    ],
    results: [],
    links: {},
    media: [
      {
        type: 'image',
        src: '/work/blender-product-video/hero.webp',
        alt: 'A rendered perfume bottle with ribbed glass and a plain label, lit in a dark teal studio on a mirror floor.',
      },
    ],
    featured: true,
  },
  {
    slug: 'mouse-shell',
    title: '3D mouse shell',
    tagline:
      'A lightweight wireless mouse shell, redesigned to flex less. Designed and simulated, not printed and tested yet.',
    status: 'design',
    period: '2026',
    role: 'Redesigned the shell and simulated it',
    stack: ['Python', 'FEA', 'PLA', 'FDM'],
    problem:
      'The shell of a lightweight wireless mouse flexes when you click: off-centre clicks bend the button pad, and sideways pushes twist the front wall. The goal was a sturdier shell with less flex at the same weight.',
    built: [
      'A braced hinge, ribs under the button pads and a collar on each plunger',
      'A finite-element check against the original',
      'A live 3D view that wipes between the original and the new shell',
    ],
    results: [],
    links: {},
    media: [
      {
        type: 'image',
        src: '/work/mouse-shell/changes.webp',
        alt: 'One stiffened shell from the front, underneath and the side, with the added parts in orange, the slimmed parts in blue and the angled button in green.',
      },
    ],
    featured: true,
  },
  {
    slug: 'switch-audit-tool',
    title: 'Switch Audit Tool',
    tagline:
      'A Windows app that asks a list of Cisco switches what is plugged in, and writes it all in one table.',
    status: 'experiment',
    period: 'Nov to Dec 2026',
    role: 'Directed a Claude PM, which ran Codex and Claude workers',
    stack: ['Python 3.12', 'Netmiko', 'CustomTkinter', 'PyInstaller', 'pytest'],
    problem:
      'By hand, you type three commands on every switch and line up the answers, port by port. This app does that for a whole list. It is an experiment, and everything shown here is demo data: 27 fake switches and a fake ServiceNow.',
    built: [
      'A read-only scan that writes one row per connected port to a CSV file',
      'Quick actions for one port at a time, with a preview, a confirm and a change log',
      'A compare tab that checks a scan against a ServiceNow device list',
      'A demo mode with 27 fake switches and a fake ServiceNow',
    ],
    results: [
      '458 tests passed, plus 12 against the running fake switches (9 December 2026)',
      'Compare has never run against a real ServiceNow',
    ],
    links: {},
    media: [
      {
        type: 'image',
        src: '/work/switch-audit-tool/scan.webp',
        alt: 'The app after a demo scan: 27 fake switches, 558 rows, with unauthorized ports in red and ports with no session in yellow.',
      },
    ],
    featured: true,
  },
  {
    slug: 'prop-firm-research',
    title: 'Prop firm research',
    tagline:
      '96 written-down trading rules, a goal of 25 that hold up, and 2 left, both unproven. Closed, goal not reached.',
    status: 'experiment',
    period: 'December 2026',
    role: 'Solo project, run with Claude agents',
    stack: ['Rust', 'Python', 'MetaTrader 5', 'NautilusTrader'],
    problem:
      'Find 25 simple trading rules that hold up and would get paid by a prop firm, a company that sells a trading test and pays out a share of the profit. I reached neither part of that goal.',
    built: [
      'A test that runs every rule in two engines and compares each trade',
      'A luck check with 1,000 shuffled price histories',
      'Clock and gap checks for price data',
      'A calculator for the odds of passing a prop firm test',
    ],
    results: [],
    links: {},
    media: [
      {
        type: 'image',
        src: '/work/prop-firm-research/results.webp',
        alt: 'A hall seen from above at its last step: two marks stand in a room with 25 places, above a shut gate and the words "Passed: 0" and "Backtests are not a promise of future results."',
      },
    ],
    featured: true,
  },
  {
    slug: 'cannon-critters',
    title: 'Cannon Critters',
    tagline:
      'A Roblox game where you are the cannonball and catch a critter where you land. In progress, not finished and not published.',
    status: 'in-progress',
    period: '2026',
    role: 'Ideas and decisions; AI agents write the code and build the models',
    stack: ['Roblox Studio', 'Luau', 'Blender'],
    problem:
      'A game where you are the cannonball: land in a nest and you catch a critter. It is not finished and not published.',
    built: [
      'A cannon you aim, with a ring that shows where you will land',
      'Nests where a landing catches a critter, with better odds of a rare one near the middle',
      'A pen where a caught critter earns coins that buy a stronger cannon',
    ],
    results: [],
    links: {},
    media: [
      {
        type: 'image',
        src: '/work/cannon-critters/cannon-critters.webp',
        alt: "Blender renders of the game's models: a Toastferret flying out of a blue cannon, above other critters on green ground.",
      },
    ],
    featured: true,
  },
]

export const projects: readonly Project[] = raw.map((p) =>
  projectSchema.parse(p),
)
