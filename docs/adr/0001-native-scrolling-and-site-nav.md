# 0001 Native scrolling and the site nav

Date: 2026-12-02 · Status: accepted (V, improvement-guide grill)

## Context

Lenis smoothed every wheel and trackpad scroll. V chose native scrolling with only in-page anchor jumps gliding, plus a sticky site nav (Work, AI, Timeline, Contact, GitHub). Three non-obvious constraints came up while building it.

## Decision

1. **Smooth scrolling only under `html:focus-within`** (`src/app/globals.css`, `@layer base`). A plain `html { scroll-behavior: smooth }` makes the browser smooth-scroll to a deep link (`/#ai`) on load. ScrollTrigger then measures mid-scroll and restores that half-way position, so the page stays near the top. With `focus-within`, smoothing only applies once a link has focus (a nav click or Tab), so deep links and find-in-page jump instantly. Safari doesn't focus links on click, so there the jump is instant, which is acceptable.
2. **`scroll-behavior: auto !important` under `prefers-reduced-motion: reduce`** (same file). ScrollTrigger records whether the scroller was smooth when first created and writes `scroll-behavior: smooth` back as an inline style after each refresh. Only an `!important` rule beats that inline style, so reduced motion stays instant even if the preference changes mid-visit.
3. **`SiteNav` links use a bare `#id` on home and `/#id` elsewhere** (`src/components/ui/SiteNav.tsx`). From `/?skip` (the link used in job applications), `/#work` changes the query string, so Next treats it as a navigation and never scrolls. A bare `#work` keeps `?skip` and scrolls natively. `SiteNav` is a client component only for `usePathname`, and it takes the GitHub URL as a prop. Importing `@/content/profile` would pull zod into the client bundle, and zod's `new Function` probe breaks the CSP (`csp.spec.ts` catches it).

4. **`<html data-scroll-behavior="smooth">`** (`src/app/layout.tsx`). After a nav click on a case study, the clicked link keeps focus across the route change, so `html:focus-within` would make Next scroll to `/#ai` smoothly while ScrollTrigger starts up, and the page lands short. Since Next 16, the attribute is what makes Next switch to `auto` during route changes (`node_modules/next/dist/docs/01-app/02-guides/upgrading/version-16.md`).

## Consequences

- Covered by `e2e/site-nav.spec.ts`: "the site nav jumps to each section below the sticky bar …", "scrolling is native …", "a deep link on load lands on its section with full motion", "the case-study nav lands on its home section with full motion", "the sticky bar paints above content and nothing sticks under it".
- If Lenis or another scroll library comes back, revisit 1 and 2.
- Client components in the layout must not import content modules that parse with zod.
