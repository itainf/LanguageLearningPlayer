import { randomId } from './identifiers'
import { parseLrc, words, type Lesson, type Book } from './materials'

export function remoteUrl(value: string): string {
  let url: URL
  try { url = new URL(value.trim()) } catch { throw new Error('请输入完整的 HTTP 或 HTTPS 文件链接。') }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) throw new Error('仅支持不含账号密码的 HTTP 或 HTTPS 链接。')
  return url.href
}

export async function loadRemoteLesson(audioInput: string, lrcInput: string, titleInput: string, bookInput = '', chapterInput = ''): Promise<Lesson> {
  const audio = remoteUrl(audioInput), lrc = remoteUrl(lrcInput)
  let response: Response
  try { response = await fetch(lrc, { signal: AbortSignal.timeout(20000), credentials: 'omit' }) }
  catch { throw new Error('字幕读取失败：请检查链接和网络。字幕服务器须允许跨域访问（CORS）。') }
  if (!response.ok) throw new Error(`字幕下载失败（HTTP ${response.status}）。请使用可直接访问的 LRC 链接。`)
  const buffer = await response.arrayBuffer()
  if (buffer.byteLength > 2 * 1024 * 1024) throw new Error('字幕文件不能超过 2 MB。')
  let text: string
  try { text = new TextDecoder('utf-8', { fatal: true }).decode(buffer) } catch { text = new TextDecoder('gb18030').decode(buffer) }
  const parsed = parseLrc(text)
  if (!parsed.cues.length || /^\s*<!doctype html|^\s*<html/i.test(text)) throw new Error('未找到有效的 LRC 时间戳，请使用字幕文件直链，不是网页链接。')
  // External material need not follow the textbook introduction conventions.
  const cues = parsed.cues.map(c => ({ ...c, body: words(c.text).length > 0 }))
  if (!cues.some(c => c.body)) throw new Error('当前听写支持英文，字幕需包含英文单词。')
  return { id: `remote-${randomId()}`, label: '自定义', chapterName: chapterInput.trim().slice(0, 100) || '未分章', bookName: bookInput.trim().slice(0, 100) || '远程课程', title: titleInput.trim().slice(0, 200) || parsed.title || '远程课程', audio, cues }
}

export function validRemoteLessons(value: unknown): value is Lesson[] {
  if (!Array.isArray(value) || value.length > 200) return false
  return value.every(l => {
    if (!l || typeof l.id !== 'string' || !/^remote-[a-zA-Z0-9-]+$/.test(l.id) || typeof l.title !== 'string' || l.title.length > 200 || l.label !== '自定义' || typeof l.audio !== 'string') return false
    if (l.bookName !== undefined && (typeof l.bookName !== 'string' || !l.bookName.trim() || l.bookName.length > 100)) return false
    if (l.chapterName !== undefined && (typeof l.chapterName !== 'string' || !l.chapterName.trim() || l.chapterName.length > 100)) return false
    try { remoteUrl(l.audio) } catch { return false }
    return Array.isArray(l.cues) && l.cues.length > 0 && l.cues.length < 20000 && l.cues.some((c: unknown) => !!c && (c as { body?: boolean }).body === true) && l.cues.every((c: { start: number; text: string; body: boolean }, i: number) => c && Number.isFinite(c.start) && c.start >= 0 && typeof c.text === 'string' && c.text.length <= 10000 && typeof c.body === 'boolean' && (i === 0 || c.start >= l.cues[i - 1].start))
  }) && new Set(value.map(l => l.id)).size === value.length
}

export function groupRemoteBooks(lessons: Lesson[]): Book[] {
  const books: Book[] = []
  for (const lesson of lessons) {
    const name = lesson.bookName?.trim() || '远程课程'
    let book = books.find(b => b.name === name)
    if (!book) { book = { id: 5 + books.length, name, subtitle: '远程音频与字幕', lessons: [] }; books.push(book) }
    book.lessons.push(lesson)
  }
  return books
}
