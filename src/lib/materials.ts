export interface Cue { start: number; end?: number; text: string; body: boolean }
export interface Lesson { id: string; label: string; title: string; audio: string; cues: Cue[]; bookName?: string; chapterName?: string }
export type CatalogLesson = Omit<Lesson, 'cues'> & { subtitle: string; cueCount: number }
export interface CatalogBook { id: number; name: string; subtitle: string; lessons: CatalogLesson[] }
export interface Book { id: number; name: string; subtitle: string; lessons: Lesson[] }

export function parseLrc(source: string): { title: string; cues: Cue[] } {
  const title = source.match(/\[ti:(.*?)\]/)?.[1]?.trim() || ''
  const cues: Cue[] = []
  for (const row of source.split(/\r?\n/)) {
    const matches = [...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)]
    const text = row.replace(/\[[^\]]*\]/g, '').trim()
    if (!text || /https?:\/\/|www\.|学习软件/i.test(text)) continue
    for (const m of matches) cues.push({ start: Number(m[1]) * 60 + Number(m[2]), text, body: true })
  }
  cues.sort((a, b) => a.start - b.start)
  const instruction = cues.findIndex(c => /listen to.*(?:tape|recording)|answer.*question/i.test(c.text))
  let bodyStart = instruction >= 0 ? instruction + 2 : 0
  if (instruction < 0) {
    while (bodyStart < cues.length && (/^lesson\s+\d+/i.test(cues[bodyStart]!.text) || normalizeWord(cues[bodyStart]!.text) === normalizeWord(title))) bodyStart++
    if (cues[bodyStart]?.text.endsWith('?')) bodyStart++
  }
  cues.forEach((c, i) => c.body = i >= bodyStart)
  return { title, cues }
}

export function dictationTokens(text: string): { word: string; prefix: string; suffix: string }[] {
  const separator = Math.max(text.lastIndexOf('|'), text.lastIndexOf('｜'))
  const original = separator < 0 ? text : text.slice(0, separator)
  const plain = original.replace(/\/[^/\r\n]*\/|／[^／\r\n]*／/g, ' ')
  const matches = [...plain.matchAll(/[a-zA-Z0-9]+(?:['’\-][a-zA-Z0-9]+)*/g)]
  const punctuation = (part: string) => part.replace(/[^\p{P}\p{S}]/gu, '')
  return matches.map((match, i) => ({
    word: match[0],
    prefix: i === 0 ? punctuation(plain.slice(0, match.index)) : '',
    suffix: punctuation(plain.slice(match.index! + match[0].length, matches[i + 1]?.index ?? plain.length)),
  }))
}
export function words(text: string): string[] { return dictationTokens(text).map(token => token.word) }
export function normalizeWord(text: string): string { return text.toLowerCase().replace(/’/g, "'").replace(/[^a-z0-9'\-]/g, '') }
export function cueIndex(cues: Cue[], time: number): number {
  let index = -1
  for (let i = 0; i < cues.length; i++) { if (cues[i]!.start > time) break; index = i }
  return index
}
export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(Number.isFinite(seconds) ? seconds : 0))
  return `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`
}
