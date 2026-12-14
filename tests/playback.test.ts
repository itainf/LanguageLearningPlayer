import { expect, it } from 'vitest'
import { sentenceEnd } from '../src/lib/playback'

it('ends exactly at the next distinct protected boundary', () => {
  const cues = [0, 3, 3, 3.1, 8].map(start => ({ start, text: 'test', body: true }))
  expect(sentenceEnd(cues, 0, 12)).toBe(3)
  expect(sentenceEnd(cues, 1, 12)).toBe(3.1)
  expect(sentenceEnd(cues, 4, 12)).toBe(12)
  expect(sentenceEnd(cues, 0, 12)).toBe(3)
})
