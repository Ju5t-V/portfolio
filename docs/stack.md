# Stack and documentation

What the portfolio is built with, how it is checked and shipped, and where each kind of documentation lives. Written 2026-12-17.

## 1. Live site: voonshaozhe.vercel.app

| Layer               | What we use                                                                                                                                                                                                                            |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework           | Next.js 16.4.6 (App Router, `src/`), `cacheComponents` and `partialPrefetching` on                                                                                                                                                     |
| UI                  | React 19.3, TypeScript (strict)                                                                                                                                                                                                        |
| Styling             | Tailwind CSS 4.3 with `@theme` tokens, plus plain CSS in `src/app/globals.css` and `home.css`                                                                                                                                          |
| Motion              | GSAP 3 + ScrollTrigger through `@gsap/react`; native scrolling (ADR 0001); page transitions use React `<ViewTransition>`                                                                                                               |
| Content             | Typed TS in `src/content/*.ts`, validated with zod; case studies are MDX (`src/content/work/*.mdx`, 11 files)                                                                                                                           |
| Data-backed figures | MT5 reports and study sources are parsed into JSON (`scripts/import-mt5-report.ts`, `scripts/studies/`); a test proves each JSON is a fresh parse of its committed source, and `figures-guard.ts` stops figures being typed into prose |
| Fonts               | Self-hosted through `next/font/google`: Archivo, Doto (dot-matrix), IBM Plex Sans and Mono                                                                                                                                             |
| Security            | Production CSP in `next.config.ts`, stricter on the rebuilt pages; `frame-src` allows only `https://pkr-uhf2w.vercel.app` (a unit test keeps it equal to the embed list)                                                               |
| Hosting             | Vercel (Hobby), deployed with `npx vercel deploy --prod` from `main`                                                                                                                                                                   |

Design language: a pit-wall telemetry screen in a Nothing-inspired style. Monochrome, one red accent, dot-matrix labels, lots of whitespace. Dark tokens `#0a0a0a / #141414 / #ededed / #8c8c8c`, red `#ff514b`; light theme `#f2f2ee / #111 / #b42324`. Motion tokens are in `src/lib/motion.ts` (see the README's Motion system table).

### Folder map

| Path                       | What is there                                                                              |
| -------------------------- | ------------------------------------------------------------------------------------------ |
| `src/app/`                 | Routes: `about`, `work/[slug]`, styleguide, OG image, sitemap, robots, `llms.txt`          |
| `src/components/`          | `motion/`, `sections/`, `seo/`, `terminal/`, `ui/`, `work/`                                |
| `src/content/`             | Projects, profile, timeline, principles, the MDX case studies, study JSONs and their tests |
| `src/lib/`                 | GSAP setup, motion tokens, theme, site config, `llms` text builder                         |
| `scripts/`                 | MT5 report importer, study importers, link and confirm checks                              |
| `e2e/`                     | 15 Playwright specs (home, about, nav, CSP, each case-study family, terminal, AEO)         |
| `tools/comment_ratchet.py` | Keeps the comment count from creeping up                                                   |
| `public/work/`             | Stills and media per project                                                               |

## 2. Quality gates

Every push to `main` runs CI (`.github/workflows/ci.yml`, Node 24). The `checks` job runs these in order:

1. `npm run lint` (ESLint 9, `eslint-config-next`)
2. Comment ratchet: `python3 tools/comment_ratchet.py check src e2e scripts tools`
3. `npx next typegen` then `npm run typecheck`
4. `npm test`: Vitest. Last local run on 2026-12-20: 23 files, 134 passed, 2 skipped.
5. `npm run check:links`
6. `npm run build` (its `prebuild` step runs `check-confirm.ts` and `build-rebuild.ts`)
7. `npx lhci autorun`: Lighthouse CI, mobile, 3 runs each on home, about and two case studies. It fails the build below performance 0.95 (0.90 on home), accessibility 1.0, best practices 0.95, SEO 1.0, or LCP above 2 s (3 s on home and Coding Survival).

At the same time the `e2e` job runs `npm run test:e2e` (Playwright with axe accessibility checks), split over four machines with `--shard`.

Rules the team works to: a task is done only when it has run for real and the evidence is linked; bugs need a failing reproduction first; V approves frames and wording before any commit or deploy; only `main` is pushed.

## 3. Rebuilt pages (P12)

`prototype/` is the source of five live pages: `/`, `/work/coding-survival`, `/work/pkr-uhf2w-radio`, `/work/blender-product-video` and `/work/mouse-shell`. It also works on its own as plain static files; there, links to pages that only exist in the app (`/about`, the other case studies) lead nowhere.

| Layer        | What we use                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Pages        | Plain HTML + ES modules: `index.html`, `coding-survival.html`, `pkr-uhf2w-radio.html`, `blender-product-video.html`, `mouse-shell.html` (the last two share `css/case.css` and `js/case-motion.js`); the list and their URLs are in `src/lib/rebuild.ts`                                                                                                                                                                                                                                                                        |
| Build        | `scripts/build-rebuild.ts` writes `public/rebuild/` (git-ignored): pages with absolute URLs and a head from `src/lib/seo.ts` and `site.ts`, assets in a folder named by their content hash. It fails on a missing link or asset, or anything from another domain. Runs in `prebuild` and from `next.config.ts` for a direct `next build` and `next dev`; restart `next dev` after editing `prototype/`            |
| Serving      | `beforeFiles` rewrites in `next.config.ts`; the generated URLs redirect to the clean ones. Pages revalidate, assets are cached for a year. `isRebuilt()` makes app links to these pages full page loads                                                                                                                                                                                                           |
| Security     | Their CSP has `script-src 'self'` only: no inline scripts, no import map                                                                                                                                                                                                                                                                                                                                          |
| 3D           | three.js 0.170.0, trimmed to the parts the pages use (121 KB instead of 262 KB gzipped). Parts are listed in `prototype/vendor/three@0.170.0/entry.js`; a unit test fails if one is missing. Rebuild: in a folder with `three@0.170.0` from npm, `esbuild entry.js --bundle --minify --format=esm --legal-comments=inline --outfile=three.custom.min.js`, then update the hash in `scripts/build-rebuild.test.ts` |
| Motion       | GSAP 3.13.0 + ScrollTrigger, in `prototype/vendor/`; native scroll. A unit test checks both files against the published SHA-384 hashes                                                                                                                                                                                                                                                                            |
| Fonts        | woff2 files and their OFL licences in `prototype/fonts/`, declared in `css/fonts.css`                                                                                                                                                                                                                                                                                                                             |
| Page changes | Cross-document View Transitions between rebuilt pages (`@view-transition` in `css/base.css`)                                                                                                                                                                                                                                                                                                                      |
| Gallery      | WebGL plates on a pinned scroll track (`js/gallery.js`); DOM cards carry matching CSS 3D transforms so clicks land                                                                                                                                                                                                                                                                                                |
| Live cards   | Radio: the live 3D board in an iframe. Coding Survival: pixel mini-game on a canvas (`js/coding-survival-game.js`, arcade overlay `js/arcade.js`). EA cards: MT5 Strategy Tester replay from the real report JSON (`js/tester.js`)                                                                                                                                                                                |
| Old links    | `js/old-links.js` sends `/#ai`, `/#timeline`, `/#lab`, `/#now` to `/about`                                                                                                                                                                                                                                                                                                                                        |
| On its own   | `python` no-store static server on `127.0.0.1:8770` (`.claude/launch.json`, config `prototype`)                                                                                                                                                                                                                                                                                                                   |
| Proof        | `e2e/home.spec.ts`, `scripts/build-rebuild.test.ts`, and the Playwright scripts under `.pm/evidence/P12.*`                                                                                                                                                                                                                                                                                                        |

The former home page is `/about`. The MDX files of the two rebuilt case studies stay as the source of their facts but are no longer rendered.

## 4. Related project

PKR-UHF2W radio site: https://pkr-uhf2w.vercel.app. A separate Vercel project from its own local repo (no remote): plain HTML/JS + three.js 0.170.0. `?embed` gives the chrome-less board that the portfolio embeds.

## 5. Where the documentation lives

| Document              | What it is for                                                                                                                                         |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `README.md`           | Overview: stack, design, motion system, how AI built it, quality gates, Lighthouse, running locally, content                                           |
| `docs/stack.md`       | This file                                                                                                                                              |
| `docs/feature-map.md` | One line per user-visible feature and how to exercise it for real; updated in the same change as the feature                                           |
| `docs/adr/`           | Architecture decisions: 0001 native scrolling and site nav; 0002 case-study hero below the first section on phones; 0003 rebuilt pages as static files |
| `.pm/TASKS.md`        | Every ticket, its owner, its "done when" and its evidence                                                                                              |
| `.pm/DECISIONS.md`    | Dated log of V's decisions and corrections                                                                                                             |
| `.pm/CHECKPOINT.md`   | Exact current state (what's in progress, ports, commits, counts)                                                                                       |
| `.pm/specs/`          | Specs per initiative, e.g. `P12-rebuild-reference.md` for the rebuild                                                                                  |
| `.pm/references/`     | Reference candidates for the rebuild board (`candidates.md`, `candidates-sheet.jpg`)                                                                   |
| `.pm/evidence/`       | Screenshots, logs and scripts proving each ticket                                                                                                      |
| Private notes vault   | Project note: links to evidence and comment audits (`comment-audits/`)                                                                                 |

`.pm/` is git-ignored: it is the working record, not part of the published repo.

## 6. Run locally

```
npm ci
npm run dev          # http://localhost:3000
npm test             # unit tests
npm run test:e2e     # Playwright (builds and starts the app)
```
