import { describe, expect, it } from 'vitest'
import { parseLrc, words, normalizeWord, cueIndex, dictationTokens } from '../src/lib/materials'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { CatalogBook, Cue } from '../src/lib/materials'

describe('LRC parsing', () => {
  it('preserves millisecond timestamps in the supplied Lesson 55 example', () => {
    expect(parseLrc('[00:00.671]Lesson 55 | 第55课\n[00:03.961]The Sawyers live /lɪv/ at 87 King Street.\n[00:08.311]In the morning.').cues.map(c => c.start)).toEqual([.671, 3.961, 8.311])
  })
  it('removes ads, sorts timestamps and separates introduction from dictation', () => {
    const lrc = '[ti:Excuse me!]\n[00:01.00]学习软件：http://example.com\n[00:02.77] \n[00:00.61]Lesson 1\n[00:02.71]Excuse me!\n[00:05.61]Listen to the tape then answer this question.\n[00:10.80]Whose handbag is it?\n[00:15.11]Excuse me!\n[00:16.66]Yes?'
    const result = parseLrc(lrc)
    expect(result.cues.map(c => c.start)).toEqual([.61, 2.71, 5.61, 10.8, 15.11, 16.66])
    expect(result.cues.filter(c => c.body).map(c => c.text)).toEqual(['Excuse me!', 'Yes?'])
  })
  it('supports repeated timestamps and intro question without explicit instruction', () => {
    const result = parseLrc('[ti:A story]\n[00:01.00][00:02.00]A story\n[00:05.00]Why was he there?\n[00:10.00]He went home.')
    expect(result.cues.filter(c => c.body)).toEqual([{ start: 10, text: 'He went home.', body: true }])
  })
})
describe('dictation and synchronization', () => {
  it('retains punctuation beside word fields without turning it into answers', () => {
    expect(dictationTokens('“Hello /həˈləʊ/, Penny!” | 你好！')).toEqual([
      { word: 'Hello', prefix: '“', suffix: ',' },
      { word: 'Penny', prefix: '', suffix: '!”' },
    ])
    expect(dictationTokens("Mrs. Sawyer isn't at home /həʊm/.")).toEqual([
      { word: 'Mrs', prefix: '', suffix: '.' },
      { word: 'Sawyer', prefix: '', suffix: '' },
      { word: "isn't", prefix: '', suffix: '' },
      { word: 'at', prefix: '', suffix: '' },
      { word: 'home', prefix: '', suffix: '.' },
    ])
  })
  it('excludes pronunciation annotations and translation from dictation tokens', () => {
    const text = 'Mrs. Sawyer stays /steɪz/ at home /həʊm/ every day. | 索耶太太每天待在家里。'
    expect(words(text)).toEqual(['Mrs', 'Sawyer', 'stays', 'at', 'home', 'every', 'day'])
    expect(words('The Sawyers live /lɪv/ at 87 King Street. | 索耶一家住在 King Street。')).toEqual(['The', 'Sawyers', 'live', 'at', '87', 'King', 'Street'])
    expect(words("It isn't ／ˈɪznt／ cold /kəʊld/ today.")).toEqual(['It', "isn't", 'cold', 'today'])
  })
  it('keeps contractions, hyphenated words and numbers together', () => {
    expect(words("'Isn't' this a twenty-year-old's ticket, number 5?")).toEqual(["Isn't", 'this', 'a', "twenty-year-old's", 'ticket', 'number', '5'])
    expect(normalizeWord('Isn’t!')).toBe("isn't")
    expect(normalizeWord('Seat.')).toBe('seat')
  })
  it('selects the new cue exactly at a boundary and keeps the last cue', () => {
    const cues = [{ start: 1, text: 'a', body: true }, { start: 3.25, text: 'b', body: true }]
    expect(cueIndex(cues, 0)).toBe(-1)
    expect(cueIndex(cues, 3.24)).toBe(0)
    expect(cueIndex(cues, 3.25)).toBe(1)
    expect(cueIndex(cues, 100)).toBe(1)
  })
  const catalogPath = 'src/data/catalog.json'
  it.skipIf(!existsSync(catalogPath))('has all 276 paired lessons with sorted cues and body text', () => {
    const catalog: CatalogBook[] = JSON.parse(readFileSync(catalogPath, 'utf8'))
    expect(catalog.map(b => b.lessons.length)).toEqual([72, 96, 60, 48])
    for (const book of catalog) for (const lesson of book.lessons) {
      const cues: Cue[] = JSON.parse(readFileSync(path.join(process.cwd(), 'public', lesson.subtitle), 'utf-8'))
      expect('cues' in lesson).toBe(false)
      expect(cues.length).toBe(lesson.cueCount)
      expect(cues.some(c => c.body)).toBe(true)
      expect(cues.every((c, i, list) => i === 0 || c.start >= list[i - 1]!.start)).toBe(true)
      expect(cues.some(c => /https?:\/\//.test(c.text))).toBe(false)
    }
  })
})
