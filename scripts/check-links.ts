import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { s4Links } from '../src/content/s4-links'
import {
  checkRange,
  countLines,
  parseBlobUrl,
  rawUrl,
  samePath,
} from './link-utils'

const signal = () => AbortSignal.timeout(15000)

async function fetchOk(url: string): Promise<Response> {
  let res = await fetch(url, {
    redirect: 'follow',
    signal: signal(),
    method: 'HEAD',
  })
  if (res.status >= 400) {
    res = await fetch(url, {
      redirect: 'follow',
      signal: signal(),
      method: 'GET',
    })
  }
  return res
}

/** Returns an error message, or null when the link is good. */
async function verify(url: string): Promise<string | null> {
  const res = await fetchOk(url)
  if (res.status >= 400) return `HTTP ${res.status}`
  if (!samePath(url, res.url)) return `redirected to ${res.url}`

  const ref = parseBlobUrl(url)
  if (!ref) return null
  const raw = await fetch(rawUrl(ref), { signal: signal() })
  if (!raw.ok) return `raw file HTTP ${raw.status}`
  return checkRange(ref, countLines(await raw.text()))
}

const workDir = join(__dirname, '..', 'src', 'content', 'work')
const caseStudyLinks = readdirSync(workDir).flatMap((file) =>
  [
    ...readFileSync(join(workDir, file), 'utf8').matchAll(
      /\]\((https:\/\/github\.com\/[^)\s]+)\)/g,
    ),
  ].map((m) => ({ label: file, url: m[1] })),
)

async function main(): Promise<void> {
  const links = [...s4Links, ...caseStudyLinks]
  let failed = 0
  for (const link of links) {
    let error: string | null
    try {
      error = await verify(link.url)
    } catch (err) {
      error = String(err)
    }
    console.log(
      `${error ? 'FAIL' : 'OK  '} ${link.label} ${link.url}${error ? ` (${error})` : ''}`,
    )
    if (error) failed++
  }
  console.log(`${links.length} link(s) checked, ${failed} failed.`)
  if (failed > 0) process.exit(1)
}

void main()
