import { s4LinkSchema, type S4Link } from './schema'

const raw: S4Link[] = [
  {
    label:
      'Requirement: convert Windows-1252 to UTF-8 instead of deleting bad bytes (README design decision)',
    url: 'https://github.com/Ju5t-V/laravel-csv-import/blob/e2a06eb5a81587d34b6f99e2654bfb96602f3493/README.md#L83-L88',
    verified: true,
  },
  {
    label: 'Build: Utf8Sanitizer, the repair steps',
    url: 'https://github.com/Ju5t-V/laravel-csv-import/blob/e2a06eb5a81587d34b6f99e2654bfb96602f3493/app/Support/Utf8Sanitizer.php#L9-L27',
    verified: true,
  },
  {
    label: 'Test: byte-level check that the registered sign becomes C2 AE',
    url: 'https://github.com/Ju5t-V/laravel-csv-import/blob/e2a06eb5a81587d34b6f99e2654bfb96602f3493/tests/Unit/Utf8SanitizerTest.php#L24-L29',
    verified: true,
  },
  {
    label: 'CI: Pint, PHPStan and Pest on PHP 8.3 and 8.4',
    url: 'https://github.com/Ju5t-V/laravel-csv-import/blob/e2a06eb5a81587d34b6f99e2654bfb96602f3493/.github/workflows/ci.yml#L43-L51',
    verified: true,
  },
  {
    label: 'README: how AI was used (PM, writers, independent review)',
    url: 'https://github.com/Ju5t-V/laravel-csv-import/blob/e2a06eb5a81587d34b6f99e2654bfb96602f3493/README.md#L128-L130',
    verified: true,
  },
  {
    label:
      'Verify: this site’s CI runs lint, types, unit, e2e and Lighthouse on every push to main and every pull request (ci.yml)',
    url: 'https://github.com/Ju5t-V/portfolio/blob/83f69249abf2c53e91a679f8bab3e5aaef925898/.github/workflows/ci.yml#L31-L40',
    verified: true,
  },
  {
    label:
      'Cross-review: the review rules this site was built under (README.md)',
    url: 'https://github.com/Ju5t-V/portfolio/blob/83f69249abf2c53e91a679f8bab3e5aaef925898/README.md#L75-L80',
    verified: true,
  },
  {
    label:
      'Gate: the production build fails while any unverified claim remains (check-confirm.ts)',
    url: 'https://github.com/Ju5t-V/portfolio/blob/83f69249abf2c53e91a679f8bab3e5aaef925898/scripts/check-confirm.ts#L7-L16',
    verified: true,
  },
]

export const s4Links: readonly S4Link[] = raw.map((l) => s4LinkSchema.parse(l))
