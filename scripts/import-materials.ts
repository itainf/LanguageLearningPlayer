import { readdir, readFile, mkdir, copyFile, writeFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseLrc } from '../src/lib/materials.ts'
import type { CatalogBook } from '../src/lib/materials.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = path.resolve(root, '../New_Concept_English-master/英音')
const names = ['基础入门', '实践与进步', '培养技能', '流利英语']
const books: CatalogBook[] = []
const folders = (await readdir(source, { withFileTypes: true })).filter(d => d.isDirectory()).sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'))
for (const folder of folders) {
  const bookId = Number(folder.name.match(/第(\d+)册/)?.[1])
  if (!bookId || bookId > 4) continue
  const dir = path.join(source, folder.name)
  const files = await readdir(dir)
  const audio = new Map(files.filter(f => /\.mp3$/i.test(f)).map(f => [path.parse(f).name, f]))
  const book: CatalogBook = { id: bookId, name: `第${bookId}册`, subtitle: names[bookId - 1]!, lessons: [] }
  for (const name of files.filter(f => /\.lrc$/i.test(f)).sort()) {
    const stem = path.parse(name).name, mp3 = audio.get(stem)
    if (!mp3) throw new Error(`缺少配套音频：${name}`)
    const label = stem.match(/^[\d-]+/)?.[0]
    if (!label) throw new Error(`无法识别课号：${name}`)
    const bytes = await readFile(path.join(dir, name))
    let text: string
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes) } catch { text = new TextDecoder('gb18030').decode(bytes) }
    const parsed = parseLrc(text)
    if (!parsed.cues.length) throw new Error(`无有效字幕：${name}`)
    const dest = path.join(root, 'public/media', `book-${bookId}`, `${label}.mp3`)
    await mkdir(path.dirname(dest), { recursive: true })
    const sourceFile = path.join(dir, mp3), srcStat = await stat(sourceFile)
    const destStat = await stat(dest).catch(() => null)
    if (!destStat || destStat.size !== srcStat.size || srcStat.mtimeMs > destStat.mtimeMs) await copyFile(sourceFile, dest)
    const subtitle = `/subtitles/book-${bookId}/${label}.json`
    const subtitleFile = path.join(root, 'public', subtitle)
    await mkdir(path.dirname(subtitleFile), { recursive: true })
    const cues = parsed.cues
    await writeFile(subtitleFile, JSON.stringify(cues, null, 2) + '\n')
    book.lessons.push({ id: `${bookId}-${label}`, label, title: parsed.title || stem, audio: `/media/book-${bookId}/${label}.mp3`, subtitle, cueCount: cues.length })
    audio.delete(stem)
  }
  if (audio.size) throw new Error(`第${bookId}册存在无字幕音频：${[...audio.values()].join(', ')}`)
  books.push(book)
}
books.sort((a, b) => a.id - b.id)
if (books.length !== 4) throw new Error('应找到完整的四册素材')
await mkdir(path.join(root, 'src/data'), { recursive: true })
await writeFile(path.join(root, 'src/data/catalog.json'), JSON.stringify(books, null, 2) + '\n')
console.log(`已导入 ${books.length} 册、${books.reduce((n, b) => n + b.lessons.length, 0)} 组音频与字幕。原素材未修改。`)
