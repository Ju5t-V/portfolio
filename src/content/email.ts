const MAILTO = /^mailto:([^?\s]+@[^?\s]+)$/i

/** The address in a plain `mailto:` url, or undefined for anything else. */
export function emailAddress(url: string | undefined): string | undefined {
  return url ? MAILTO.exec(url)?.[1] : undefined
}
