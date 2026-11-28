import { describe, expect, it, vi } from 'vitest'
import { claimBoot } from './boot'

function createStorage() {
  const entries = new Map<string, string>()

  return {
    getItem: vi.fn((key: string) => entries.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => entries.set(key, value)),
  }
}

describe('hero boot eligibility', () => {
  it('plays once in each session', () => {
    const location = { search: '?project=home', hash: '' }
    const storage = createStorage()

    expect(claimBoot(location, () => storage)).toBe(true)
    expect(claimBoot(location, () => storage)).toBe(false)
    expect(claimBoot(location, createStorage)).toBe(true)
  })

  it.each([
    '?skip',
    '?skip=false',
    '?utm_source=application',
    '?utm_custom=',
    '?ref=',
  ])('skips the sequence for %s', (search) => {
    const getStorage = vi.fn(createStorage)

    expect(claimBoot({ search, hash: '' }, getStorage)).toBe(false)
    expect(getStorage).not.toHaveBeenCalled()
  })

  it('skips hash deep links', () => {
    expect(claimBoot({ search: '', hash: '#work' }, createStorage)).toBe(false)
  })

  it('skips when storage is unavailable', () => {
    expect(
      claimBoot({ search: '', hash: '' }, () => {
        throw new Error('Storage disabled')
      }),
    ).toBe(false)
  })

  it('skips when the session cannot be marked as played', () => {
    const storage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('Storage full')
      },
    }

    expect(claimBoot({ search: '', hash: '' }, () => storage)).toBe(false)
  })
})
