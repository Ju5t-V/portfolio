export interface BlobRef {
  owner: string
  repo: string
  sha: string
  path: string
  start?: number
  end?: number
}

const BLOB = /^\/([^/]+)\/([^/]+)\/blob\/([0-9a-f]{40})\/(.+)$/

export function parseBlobUrl(raw: string): BlobRef | null {
  const url = new URL(raw)
  if (url.hostname !== 'github.com') return null
  const m = BLOB.exec(url.pathname)
  if (!m) return null
  const range = /^#L(\d+)(?:-L(\d+))?$/.exec(url.hash)
  const start = range ? Number(range[1]) : undefined
  const end = range ? Number(range[2] ?? range[1]) : undefined
  return { owner: m[1], repo: m[2], sha: m[3], path: m[4], start, end }
}

export function rawUrl(ref: BlobRef): string {
  return `https://raw.githubusercontent.com/${ref.owner}/${ref.repo}/${ref.sha}/${ref.path}`
}

export function countLines(text: string): number {
  if (text === '') return 0
  const lines = text.split('\n').length
  return text.endsWith('\n') ? lines - 1 : lines
}

/** Returns an error message, or null when the range exists in the file. */
export function checkRange(ref: BlobRef, lines: number): string | null {
  if (ref.start === undefined || ref.end === undefined) return null
  if (ref.start < 1 || ref.end < ref.start) {
    return `invalid line range L${ref.start}-L${ref.end}`
  }
  if (ref.end > lines) {
    return `L${ref.start}-L${ref.end} is past the end (${lines} lines)`
  }
  return null
}

/** True when a redirect landed on the same path as the request. */
export function samePath(requested: string, final: string): boolean {
  const a = new URL(requested)
  const b = new URL(final)
  return (
    a.origin === b.origin &&
    decodeURIComponent(a.pathname) === decodeURIComponent(b.pathname)
  )
}

type FetchFn = (input: string, init: RequestInit) => Promise<Response>

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export const isTransient = (status: number) =>
  status === 429 || status >= 500

export async function fetchWithRetry(
  url: string,
  init: RequestInit,
  fetchFn: FetchFn = fetch,
  delays: readonly number[] = [2000, 5000],
): Promise<Response> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetchFn(url, {
      ...init,
      signal: AbortSignal.timeout(15000),
    })
    if (!isTransient(res.status) || attempt >= delays.length) return res
    await res.body?.cancel()
    await sleep(delays[attempt])
  }
}
