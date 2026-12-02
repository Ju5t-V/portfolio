# 0002 Case-study hero below the first section on phones

Date: 2026-12-02 · Status: accepted (V chose option 1b)

## Context
Adding the Coding Survival hero image made it the largest element in the first phone screen. Lighthouse mobile then dropped from 100 to 91–93, with LCP about 3.2–3.9 s against the 2 s budget. In the simulated slow-4G run, the image shares bandwidth with the fonts (~130 KB) and JS (163 KB); real load is about 0.2 s. Three loading fixes failed: eager loading with `fetchPriority="high"`, a smaller poster plus a `sizes` hint on the review still, and `preload`.

## Decision
Below 48rem, `.work-body` becomes `display: contents`. The first `h2` and its blocks get `order: 1`, the hero (`.work-media`) `order: 2`, and everything from the second `h2` on (plus the footer) `order: 3` (`src/styles/work.css`). The first section's text leads on phones and the hero sits just below the fold, so the LCP element is text. Desktop is unchanged, and the image keeps Next's default lazy loading.

## Consequences
- Case study Lighthouse mobile back to 100, LCP ~0.77 s; CI now audits `/work/coding-survival` too (`lighthouserc.json`).
- Every case study must start its MDX with an `h2` section. `e2e/coding-survival.spec.ts` › "on phones every case study puts its hero right after the first section" checks all four.
- The DOM order is unchanged, so screen readers and the view-transition morph are unaffected. Only the visual order changes, on phones.
