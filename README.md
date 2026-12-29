# Portfolio: Pit Wall

A motion-designed personal portfolio for Voon Shao Zhe (V), styled as a race engineer's telemetry screen.

**Live:** https://voonshaozhe.vercel.app

## Stack

- Next.js 16 (App Router, `src/`), React 19, TypeScript strict
- Tailwind CSS v4 with `@theme` tokens
- GSAP 3 + ScrollTrigger through `@gsap/react`; native scrolling
- Typed TS content in `src/content`, validated with zod; MDX case studies
- Fonts self-hosted through `next/font/google`
- Vitest, Playwright + axe, Lighthouse CI, ESLint, Prettier
- Vercel (Hobby)

## Design

The concept is a pit-wall telemetry screen: sectors (S1 to S5) instead of sections, live readouts, a speed trace through the page. The visual language is Nothing-inspired: monochrome, one red accent, dot-matrix labels, a lot of whitespace. It is inspired by that look, not a copy. No proprietary fonts, logos or imagery.

Type:

- **Archivo** (variable, width axis animated in the hero) for the name and display text
- **Doto** (open licence) for sector labels, readouts and big numerals
- **IBM Plex Sans / Mono** for prose and small labels

Tokens:

| Token | Dark (default) | Light     |
| ----- | -------------- | --------- |
| bg    | `#0A0A0A`      | `#F2F2EE` |
| panel | `#141414`      | `#FFFFFF` |
| text  | `#EDEDED`      | `#111111` |
| muted | `#8C8C8C`      | `#5C5C5C` |
| red   | `#FF514B`      | `#B42324` |

Red is the only accent. Contrast was checked against WCAG AA (for example, red on panel is 5.7:1 in dark). The theme is dark by default with a light toggle.

## Motion system

Tokens live in `src/lib/motion.ts` and are mirrored as CSS variables.

| Token         | Value                                             |
| ------------- | ------------------------------------------------- |
| `dur.instant` | 0.12 s                                            |
| `dur.fast`    | 0.2 s                                             |
| `dur.base`    | 0.32 s                                            |
| `dur.slow`    | 0.6 s                                             |
| `dur.scene`   | 0.9 s                                             |
| `ease.out`    | `expo.out`                                        |
| `ease.inOut`  | `power3.inOut`                                    |
| `ease.snap`   | `back.out(1.4)`, small UI only                    |
| `stagger`     | 0.04 to 0.06 s per item, 0.4 s max across a group |

Principles:

- Motion explains, it never decorates. Fast in, calm out. Only the live pulse loops.
- Animate only transform, opacity, clip-path, sparing blur and font-variation-settings.
- Content is readable without JS. GSAP is loaded after hydration and only sets initial states then.
- No animation on high-frequency actions. Hover effects only on `(hover: hover)` and `(pointer: fine)`.

Reduced motion: no smooth anchor scrolling, no pinning, scrubbing or parallax. Reveals become 0.2 s fades, the boot readout is skipped and the hero shows at its final width.

Other pieces: scrolling is native. Only in-page anchor jumps glide (CSS `scroll-behavior`), and never under reduced motion. Page transitions between home and case studies use the native React `<ViewTransition>` only (no GSAP fallback); under reduced motion there is plain navigation.

## Built with AI: how

I own the project and every decision. Claude acts as project manager: it writes the briefs, runs the tests and makes the commits. The work goes to Claude subagents, each with a fixed job, model and effort: Haiku reads and searches, Sonnet builds and tests, Opus designs, reviews and takes the risky work. Until 22 December 2026 Codex (GPT-6.2 Astra and Sol) did part of the building and reviewing.

Rules:

- Every brief has a definition of done.
- One agent owns one file at a time.
- No agent reviews its own work: a separate reviewer gets only the ticket and the diff.
- The PM runs the tests and makes the commits, not the builder agents.
- A security review runs before any push.
- A content confirm gate means nothing invented ships (see Content).

## Quality gates

CI runs these on every push to `main` and every pull request:

- `npm run lint` (ESLint)
- `python3 tools/comment_ratchet.py check src e2e scripts tools` (no new code comments; real decisions go in `docs/adr/`)
- `npm run typecheck` (`tsc --noEmit`)
- `npm test` (Vitest)
- `npm run check:links` (link checker)
- `npm run build`, which runs the confirm gate first
- `npm run test:e2e` (Playwright with axe accessibility checks)
- `npx lhci autorun` (Lighthouse CI, mobile, 3 runs), asserting from `lighthouserc.json`:
  - Performance at least 0.95 (0.90 on home), Accessibility 1, Best Practices at least 0.95, SEO 1
  - LCP at most 2000 ms (3000 ms on home and Coding Survival), CLS at most 0.05
  - Total script size at most 220 KB (gzipped)

JS budget: home JS loaded before hydration is at most 160 KB gzipped (137 KB measured). GSAP and the other motion code load after hydration, which brings the total to about 200 KB. CI asserts the total at 220 KB to catch regressions.

## Lighthouse

Mobile, against the live site (3 runs, 2026-11-29). LCP 0.9–1.2 s, CLS ≤ 0.001, TBT ≤ 35 ms.

| Category       | Budget | Score |
| -------------- | ------ | ----- |
| Performance    | >= 95  | 100   |
| Accessibility  | 100    | 100   |
| Best Practices | >= 95  | 100   |
| SEO            | 100    | 100   |

## Run locally

```bash
npm ci
npm run dev
```

Open http://localhost:3000.

Environment:

- `NEXT_PUBLIC_SITE_URL`: the site origin, for example `https://example.com`. Optional in development (falls back to `http://localhost:3000`), required for public builds (production on Vercel, or production builds on CI).
- `CONFIRM_GATE=1`: turns the confirm gate on locally. It is always on for Vercel production builds.

Other scripts: `npm run build`, `npm start`, `npm run test:e2e`, `npm run check:confirm`.

## Content

Content is typed TS in `src/content`. Anything not yet verified carries a `confirm` flag: a list of notes saying what needs checking. In dev and preview the flags show as badges.

The production build fails while any flag remains (`npm run check:confirm` lists them). To resolve a flag:

1. Verify the claim against its source.
2. Fix the copy if needed, or cut the claim if it can't be verified.
3. Remove the note from the item's `confirm` array.
4. Re-run `CONFIRM_GATE=1 npm run check:confirm` until it passes.
