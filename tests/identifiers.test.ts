import { afterEach, expect, it, vi } from 'vitest'
import { createHash, webcrypto } from 'node:crypto'
import { sha256Hex, randomId } from '../src/lib/identifiers'
afterEach(() => vi.unstubAllGlobals())
it('keeps SHA-256 identical without SubtleCrypto, including UTF-8 and padding boundaries', async () => {
  vi.stubGlobal('crypto', { getRandomValues: webcrypto.getRandomValues.bind(webcrypto) })
  for (const text of ['', 'abc', '英语😀', ...[55,56,63,64,65,128,1000].map(n => 'x'.repeat(n)), 'https://nce.ichochy.com/data.json\nNCE1\n053&054.An Interesting Climate']) {
    expect(await sha256Hex(text)).toBe(createHash('sha256').update(text).digest('hex'))
  }
})
it('creates distinct RFC4122 v4 identifiers without randomUUID', () => {
  vi.stubGlobal('crypto', { getRandomValues: webcrypto.getRandomValues.bind(webcrypto) })
  const a = randomId(), b = randomId()
  expect(a).toMatch(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/)
  expect(a).not.toBe(b)
})
