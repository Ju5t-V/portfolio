import { describe, expect, it } from 'vitest'
import {
  checkRange,
  countLines,
  fetchWithRetry,
  parseBlobUrl,
  rawUrl,
  samePath,
} from './link-utils'

const SHA = 'e2a06eb5a81587d34b6f99e2654bfb96602f3493'
const url = `https://github.com/o/r/blob/${SHA}/app/A.php#L9-L27`

describe('link utils', () => {
  it('parses a pinned blob URL with a range', () => {
    const ref = parseBlobUrl(url)
    expect(ref).toMatchObject({ owner: 'o', repo: 'r', path: 'app/A.php' })
    expect([ref?.start, ref?.end]).toEqual([9, 27])
    expect(rawUrl(ref!)).toBe(
      `https://raw.githubusercontent.com/o/r/${SHA}/app/A.php`,
    )
  })

  it('ignores non-blob and unpinned URLs', () => {
    expect(parseBlobUrl('https://example.com/a')).toBeNull()
    expect(parseBlobUrl('https://github.com/o/r/blob/main/a.md')).toBeNull()
  })

  it('counts lines with or without a trailing newline', () => {
    expect(countLines('')).toBe(0)
    expect(countLines('a\nb')).toBe(2)
    expect(countLines('a\nb\n')).toBe(2)
  })

  it('validates ranges against the line count', () => {
    const ref = parseBlobUrl(url)!
    expect(checkRange(ref, 27)).toBeNull()
    expect(checkRange(ref, 26)).toMatch(/past the end/)
    expect(checkRange({ ...ref, start: 5, end: 3 }, 50)).toMatch(/invalid/)
    expect(
      checkRange({ ...ref, start: undefined, end: undefined }, 1),
    ).toBeNull()
  })

  it('detects redirects to a different path', () => {
    expect(samePath(url, url)).toBe(true)
    expect(samePath(url, 'https://github.com/o/r')).toBe(false)
    expect(samePath(url, `https://github.com/o/r2/blob/${SHA}/app/A.php`)).toBe(
      false,
    )
  })
})

describe('fetchWithRetry', () => {
  const fakeFetch = (statuses: number[]) => {
    const calls: { input: string; init: RequestInit }[] = []
    const fn = async (input: string, init: RequestInit) => {
      calls.push({ input, init })
      return new Response(null, { status: statuses[calls.length - 1] ?? 418 })
    }
    return { fn, calls }
  }

  it('passes the request through with a fresh timeout on each attempt', async () => {
    const { fn, calls } = fakeFetch([503, 200])
    await fetchWithRetry('https://github.com/x', { method: 'HEAD' }, fn, [0])
    expect(calls.map((c) => c.init.method)).toEqual(['HEAD', 'HEAD'])
    expect(calls[0].init.signal).toBeInstanceOf(AbortSignal)
    expect(calls[1].init.signal).not.toBe(calls[0].init.signal)
  })

  it('retries a 503 and returns the 200 that follows', async () => {
    const { fn, calls } = fakeFetch([503, 200])
    const res = await fetchWithRetry('https://github.com/x', {}, fn, [0, 0])
    expect(res.status).toBe(200)
    expect(calls).toHaveLength(2)
  })

  it('retries a 429', async () => {
    const { fn, calls } = fakeFetch([429, 429, 200])
    const res = await fetchWithRetry('https://github.com/x', {}, fn, [0, 0])
    expect(res.status).toBe(200)
    expect(calls).toHaveLength(3)
  })

  it('does not retry a 404', async () => {
    const { fn, calls } = fakeFetch([404, 200])
    const res = await fetchWithRetry('https://github.com/x', {}, fn, [0, 0])
    expect(res.status).toBe(404)
    expect(calls).toHaveLength(1)
  })

  it('returns the last 5xx once the retries run out', async () => {
    const { fn, calls } = fakeFetch([500, 502, 503])
    const res = await fetchWithRetry('https://github.com/x', {}, fn, [0, 0])
    expect(res.status).toBe(503)
    expect(calls).toHaveLength(3)
  })
})
