import { sha256Hex } from './identifiers'
import Dexie, { type Table } from 'dexie'
import { parseLrc, type Cue } from './materials'
import { remoteUrl } from './remote'

// Keep the original identifiers for existing progress and backups.
const LEGACY_INDEX = 'https://nce.ichochy.com/data.json'
export interface OnlineBook { source?: string; key: string; title: string; path: string }
export interface OnlineCourse { id: string; label: string; title: string; filename: string; audio: string; lrc: string }
export interface OnlineSelection { book: OnlineBook; course: OnlineCourse; cues: Cue[] }
const cache = new Dexie('language-player-online-cache') as Dexie & { items: Table<{ key: string; value: unknown }, string> }
cache.version(1).stores({ items: 'key' })

export function onlineBookId(key: string, source = LEGACY_INDEX): number {
  if (source !== LEGACY_INDEX) key = JSON.stringify([source, key])
  let hash = 2166136261
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return -((hash >>> 0) % 2147483646) - 1
}
export function resourceUrl(book: OnlineBook, filename: string, extension: string): string {
  return `${remoteUrl(book.path).replace(/\/$/, '')}/${encodeURIComponent(filename)}.${extension}`
}
async function request(url: string): Promise<Response> {
  const response = await fetch(url, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(20000) })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response
}
export async function cached<T>(key: string, fetcher: () => Promise<T>, force = false): Promise<T> {
  if (!force) {
    const old = await cache.items.get(key).catch(() => undefined)
    if (old) return old.value as T
  }
  const value = await fetcher()
  await cache.items.put({ key, value }).catch(() => {})
  return value
}
export async function getOnlineBooks(source: string, force = false): Promise<OnlineBook[]> {
  return cached(source === LEGACY_INDEX ? 'books' : 'books:' + source, async () => {
    const data = await (await request(source)).json()
    if (!Array.isArray(data.books) || !data.books.length || data.books.length > 100) throw new Error('书籍目录格式无效')
    const books: OnlineBook[] = data.books.map((b: OnlineBook) => {
      if (!b || typeof b.key !== 'string' || !b.key || b.key.length > 100 || typeof b.title !== 'string' || !b.title || b.title.length > 200) throw new Error('书籍信息无效')
      if (typeof b.path !== 'string' || !b.path.trim() || /[\r\n]/.test(b.key)) throw new Error('课本路径或标识无效')
      const path = new URL(remoteUrl(new URL(b.path, source).href))
      if (path.search || path.hash) throw new Error('课本路径应为目录地址')
      return { key: b.key, title: b.title, path: path.href, source }
    })
    if (new Set(books.map(b => onlineBookId(b.key, source))).size !== books.length) throw new Error('书籍标识重复')
    return books
  }, force)
}
export async function getOnlineCourses(book: OnlineBook, force = false): Promise<OnlineCourse[]> {
  const source = book.source ?? LEGACY_INDEX
  const cacheKey = source === LEGACY_INDEX ? 'courses:' + book.key : 'units:' + JSON.stringify([source, book.key, book.path])
  return cached(cacheKey, async () => {
    const data = await (await request(`${book.path.replace(/\/$/, '')}/book.json`)).json()
    if (!Array.isArray(data.units) || !data.units.length || data.units.length > 2000) throw new Error('课程目录格式无效')
    const courses = await Promise.all(data.units.map(async (unit: { title: string; filename: string }, index: number) => {
      if (!unit || typeof unit.title !== 'string' || !unit.title || unit.title.length > 500 || typeof unit.filename !== 'string' || !unit.filename || unit.filename.length > 500 || /[\/\\]/.test(unit.filename)) throw new Error('课程信息无效')
      const hash = (await sha256Hex(`${source}\n${book.key}\n${unit.filename}`)).slice(0, 32)
      return { id: `online-${hash}`, title: unit.title, filename: unit.filename, label: unit.title.match(/^[\d&-]+/)?.[0] || String(index + 1), audio: resourceUrl(book, unit.filename, 'mp3'), lrc: resourceUrl(book, unit.filename, 'lrc') }
    }))
    if (new Set(courses.map(c => c.id)).size !== courses.length) throw new Error('课程标识重复')
    return courses
  }, force)
}
export async function getOnlineCues(course: OnlineCourse): Promise<Cue[]> {
  return cached(`subtitle:${course.id}`, async () => {
    const bytes = await (await request(course.lrc)).arrayBuffer()
    if (bytes.byteLength > 2 * 1024 * 1024) throw new Error('字幕文件过大')
    let text: string
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch { text = new TextDecoder('gb18030').decode(bytes) }
    const cues = parseLrc(text).cues
    if (!cues.length) throw new Error('字幕中没有有效时间戳')
    return cues
  })
}
export function validateOnlineSelection(data: OnlineSelection): boolean {
  try {
    if (!data || !data.book || !data.course || typeof data.book.key !== 'string' || typeof data.book.title !== 'string' || !/^online-[a-f0-9]{32}$/.test(data.course.id)) return false
    if (data.book.source !== undefined) remoteUrl(data.book.source)
    remoteUrl(data.book.path)
    if (data.course.audio !== resourceUrl(data.book, data.course.filename, 'mp3') || data.course.lrc !== resourceUrl(data.book, data.course.filename, 'lrc')) return false
    return Array.isArray(data.cues) && data.cues.length > 0 && data.cues.length < 20000 && data.cues.every((c, i) => c && Number.isFinite(c.start) && c.start >= 0 && typeof c.text === 'string' && typeof c.body === 'boolean' && (i === 0 || c.start >= data.cues[i - 1]!.start))
  } catch { return false }
}
