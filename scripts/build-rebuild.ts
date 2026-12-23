import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, posix } from 'node:path'
import { projects } from '../src/content/projects'
import {
  generatedUrl,
  rebuiltFiles,
  rebuiltPages,
  type RebuiltFile,
} from '../src/lib/rebuild'
import {
  jsonLdText,
  ogImage,
  personJsonLd,
  projectJsonLd,
  workMeta,
} from '../src/lib/seo'
import {
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_TITLE,
  absoluteUrl,
} from '../src/lib/site'

const ASSET_DIRS = ['assets', 'css', 'fonts', 'js', 'vendor']

const featured = projects.filter((p) => p.featured)

const routes = new Set([
  ...Object.values(rebuiltPages),
  '/about',
  ...featured.map((p) => `/work/${p.slug}`),
])

const embedOrigins = new Set(
  projects.flatMap((p) =>
    p.media.filter((m) => m.type === 'embed').map((m) => new URL(m.src).origin),
  ),
)

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

export function renderHead(file: RebuiltFile): string {
  const project = featured.find((p) => `/work/${p.slug}` === rebuiltPages[file])
  if (!project && file !== 'index.html') {
    throw new Error(`${file} has no featured project`)
  }
  const { title, description, url } = project
    ? workMeta(project)
    : {
        title: SITE_TITLE,
        description: SITE_DESCRIPTION,
        url: absoluteUrl('/'),
      }
  const image = absoluteUrl(ogImage.path)
  const meta = [
    ['name', 'description', description],
    ['property', 'og:title', title],
    ['property', 'og:description', description],
    ['property', 'og:url', url],
    ['property', 'og:type', project ? 'article' : 'website'],
    ['property', 'og:image', image],
    ['property', 'og:image:width', String(ogImage.width)],
    ['property', 'og:image:height', String(ogImage.height)],
    ['property', 'og:image:alt', `${SITE_NAME} — portfolio`],
    ['name', 'twitter:card', 'summary_large_image'],
    ['name', 'twitter:title', title],
    ['name', 'twitter:description', description],
    ['name', 'twitter:image', image],
  ].map(
    ([key, name, content]) =>
      `<meta ${key}="${name}" content="${escapeHtml(content)}" />`,
  )
  const data = project ? [personJsonLd, projectJsonLd(project)] : [personJsonLd]
  return [
    `<title>${escapeHtml(title)}</title>`,
    ...meta,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    '<link rel="icon" href="/favicon.ico" sizes="48x48" type="image/x-icon" />',
    ...data.map(
      (d) => `<script type="application/ld+json">${jsonLdText(d)}</script>`,
    ),
  ].join('\n    ')
}

export function renderPage(
  file: RebuiltFile,
  html: string,
  assetBase: string,
  hasAsset: (path: string) => boolean,
): string {
  const fail = (why: string): never => {
    throw new Error(`prototype/${file}: ${why}`)
  }
  const resolve = (attr: string, value: string): string => {
    if (/^(#|mailto:)/.test(value)) return value
    if (value.startsWith('//') || /^[a-z][a-z\d+.-]*:/i.test(value)) {
      const allowed =
        attr === 'href'
          ? value.startsWith('https://')
          : URL.canParse(value) && embedOrigins.has(new URL(value).origin)
      return allowed ? value : fail(`external ${attr} "${value}"`)
    }
    const [path, hash] = value.split('#')
    const page = path in rebuiltPages && rebuiltPages[path as RebuiltFile]
    if (page) return hash ? `${page}#${hash}` : page
    if (routes.has(path)) return value
    return hasAsset(path) ? `${assetBase}/${path}` : fail(`missing "${value}"`)
  }

  const body = html.replace(/ *<link rel="icon"[^>]*>\r?\n/, '')
  if (!/<title>[^<]*<\/title>/.test(body)) fail('no <title> to replace')
  if (/<link[^>]+href="(?:https?:|[/]{2})/.test(body)) fail('external <link>')
  return body
    .replace(
      /(?<=\s)(href|src|srcset|poster|data-src|data-srcset)="([^"]*)"/g,
      (_, attr: string, value: string) => `${attr}="${resolve(attr, value)}"`,
    )
    .replace(/<title>[^<]*<\/title>/, () => renderHead(file))
}

export function localRefs(path: string, text: string): string[] {
  const refs = path.endsWith('.css')
    ? text
        .replace(/url\(\s*(['"]?)data:[\s\S]*?\1\s*\)/g, '')
        .matchAll(/url\(['"]?([^'")]+)['"]?\)/g)
    : text.matchAll(/(?:\bfrom\s*|\bimport\s*\(?\s*)['"]([^'"]+)['"]/g)
  return Array.from(refs, ([, ref]) => ref)
    .filter((ref) => !ref.startsWith('#'))
    .map((ref) => posix.join(posix.dirname(path), ref))
}

function readAssets(source: string): Map<string, Buffer> {
  const paths = ASSET_DIRS.flatMap((dir) =>
    readdirSync(join(source, dir), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) =>
        join(entry.parentPath, entry.name)
          .slice(source.length + 1)
          .replaceAll('\\', '/'),
      ),
  ).sort()
  return new Map(paths.map((path) => [path, readFileSync(join(source, path))]))
}

function writeIfChanged(path: string, data: Buffer) {
  if (existsSync(path) && readFileSync(path).equals(data)) return
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, data)
}

export function buildRebuild(root: string) {
  const source = join(root, 'prototype')
  const target = join(root, 'public', 'rebuild')
  const assets = readAssets(source)

  for (const [path, data] of assets) {
    if (path.startsWith('vendor/') || !/\.(css|js)$/.test(path)) continue
    for (const ref of localRefs(path, data.toString('utf8'))) {
      if (!assets.has(ref)) {
        throw new Error(`prototype/${path}: missing "${ref}"`)
      }
    }
  }

  const digest = createHash('sha256')
  for (const [path, data] of assets) digest.update(`${path}\0`).update(data)
  const hash = digest.digest('hex').slice(0, 12)

  const pages = rebuiltFiles.map((file) => ({
    path: join(root, 'public', generatedUrl(file)),
    data: Buffer.from(
      renderPage(
        file,
        readFileSync(join(source, file), 'utf8'),
        `/rebuild/${hash}`,
        (path) => assets.has(path),
      ),
    ),
  }))

  for (const [path, data] of assets) {
    writeIfChanged(join(target, hash, path), data)
  }
  for (const { path, data } of pages) writeIfChanged(path, data)

  for (const name of readdirSync(target)) {
    if (/^[0-9a-f]{12}$/.test(name) && name !== hash) {
      rmSync(join(target, name), { recursive: true })
    }
  }
}

if (process.argv[1]?.endsWith('build-rebuild.ts')) buildRebuild(process.cwd())
