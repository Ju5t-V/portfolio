# 0003 Rebuilt pages are static files built from `prototype/`

Date: 2026-12-20 · Status: accepted (PM, P12.9)

## Context

The rebuild of the home page, Coding Survival and the kart radio was designed and checked as plain HTML and ES modules in `prototype/`. Porting it to React would mean proving all of its motion again. V wanted it on the live site, with every page and fact of the old site still reachable.

## Decision

1. **`prototype/` stays the only source.** `scripts/build-rebuild.ts` writes `public/rebuild/` (git-ignored), and `beforeFiles` rewrites in `next.config.ts` serve the pages at `/`, `/work/coding-survival` and `/work/pkr-uhf2w-radio`. The list is in `src/lib/rebuild.ts`. The script also runs from `next.config.ts`, because `next build` and `next dev` can be started without `prebuild`, and because only Next loads `.env.local`, which sets the site URL in the head.
2. **One hash for all assets.** They go in `public/rebuild/<hash>/`, named by their combined content. Relative imports between modules, stylesheets and fonts keep working unchanged, the folder can be cached for a year, and a redeploy can never mix old and new files.
3. **No inline scripts.** Modules import three.js by path instead of through an import map, and the old-link redirect is a file, so these pages get `script-src 'self'` without `'unsafe-inline'` or hashes. JSON-LD is data, which the policy doesn't cover; `jsonLdText` escapes `<` so its content can't close the element.
4. **The head comes from `src/lib/seo.ts` and `src/lib/site.ts`**, which the Next pages use too. The job title there is factual, not marketing.
5. **Links to these pages are plain `<a>`** (`isRebuilt()`). They are outside the App Router, so a Next `<Link>` would prefetch HTML it can't use.
6. **The old home is `/about`.** `SiteNav` uses a bare `#id` there and `/about#id` elsewhere, which replaces `/#id` in ADR 0001. Hash fragments never reach the server, so `js/old-links.js` forwards `/#ai`, `/#timeline`, `/#lab` and `/#now` in the browser.
7. **`src/proxy.ts` redirects encoded spellings** such as `/work/coding%2Dsurvival`, which the rewrites don't match.

## Consequences

- Covered by `scripts/build-rebuild.test.ts`, `e2e/home.spec.ts` and `e2e/csp.spec.ts`.
- The build fails on a missing link or asset, and on anything loaded from another domain except the radio board.
- Restart `next dev` after editing `prototype/`.
- The MDX files of the two rebuilt case studies are no longer rendered; they stay as the source of their facts.
