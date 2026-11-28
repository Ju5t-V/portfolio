export const BOOT_SESSION_KEY = 'portfolio:hero-boot'

export function claimBoot(
  location: Pick<Location, 'search' | 'hash'>,
  getStorage: () => Pick<Storage, 'getItem' | 'setItem'>,
) {
  const params = new URLSearchParams(location.search)
  if (location.hash || params.has('skip') || params.has('ref')) return false
  if (Array.from(params.keys()).some((key) => key.startsWith('utm_'))) {
    return false
  }

  try {
    const storage = getStorage()
    if (storage.getItem(BOOT_SESSION_KEY)) return false
    storage.setItem(BOOT_SESSION_KEY, '1')
    return true
  } catch {
    return false
  }
}
