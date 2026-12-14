import { afterEach, expect, it, vi } from 'vitest'
import { getOnlineCourses, onlineBookId, resourceUrl } from '../src/lib/online'
afterEach(() => vi.unstubAllGlobals())

it('uses each book path and the filename rather than display title', () => {
  const book = { key: 'NCE1(85)', title: '85版', path: 'https://85.mleo.site/NCE1' }
  expect(resourceUrl(book, 'NCE1(1985 British accent)_055', 'mp3')).toBe('https://85.mleo.site/NCE1/NCE1(1985%20British%20accent)_055.mp3')
  expect(resourceUrl({ ...book, path: 'https://nce.mleo.site/NCE1' }, '053&054.An Interesting Climate', 'lrc')).toBe('https://nce.mleo.site/NCE1/053%26054.An%20Interesting%20Climate.lrc')
  expect(onlineBookId('NCE1')).not.toBe(onlineBookId('NCE1(85)'))
  expect(onlineBookId('NCE1')).toBeLessThan(0)
})

it('keeps course identifiers stable when the server changes ordering or titles', async () => {
  const a = { title: '053&054.An Interesting Climate', filename: '053&054.An Interesting Climate' }
  const b = { title: '055&056.The Sawyer Family', filename: '055&056.The Sawyer Family' }
  vi.stubGlobal('fetch', vi.fn().mockImplementationOnce(() => Promise.resolve(new Response(JSON.stringify({ units: [a, b] })))).mockImplementationOnce(() => Promise.resolve(new Response(JSON.stringify({ units: [b, { ...a, title: 'New display title' }] })))))
  const book = { key: 'NCE1', title: 'NCE1', path: 'https://nce.mleo.site/NCE1' }
  const first = await getOnlineCourses(book, true), second = await getOnlineCourses(book, true)
  expect(first[0]!.id).toBe(second[1]!.id)
  expect(first[0]!.id.length).toBeLessThan(80)
})
