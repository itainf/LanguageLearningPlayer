import { afterEach, expect, it, vi } from 'vitest'
import { loadRemoteLesson, remoteUrl, validRemoteLessons, groupRemoteBooks } from '../src/lib/remote'

afterEach(() => vi.unstubAllGlobals())
it('rejects non-web URLs and embedded credentials', () => {
  for (const url of ['file:///a.mp3', 'javascript:alert(1)', 'https://user:pass@example.com/a.mp3', 'not a URL']) expect(() => remoteUrl(url)).toThrow()
})
it('imports external timed English lines, including an opening question', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('[ti:Remote test]\n[00:01.00]How are you?\n[00:03.00]Very well.')))
  const lesson = await loadRemoteLesson('https://example.com/a.mp3', 'https://example.com/a.lrc', '')
  expect(lesson.title).toBe('Remote test')
  expect(lesson.cues.map(c => c.body)).toEqual([true, true])
  expect(validRemoteLessons([lesson])).toBe(true)
  expect(validRemoteLessons([{ ...lesson, audio: 'javascript:alert(1)' }])).toBe(false)
})
it('reports network, HTTP and invalid file errors', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  await expect(loadRemoteLesson('https://e.com/a.mp3', 'https://e.com/a.lrc', '')).rejects.toThrow('CORS')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 403 })))
  await expect(loadRemoteLesson('https://e.com/a.mp3', 'https://e.com/a.lrc', '')).rejects.toThrow('403')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>share page</html>')))
  await expect(loadRemoteLesson('https://e.com/a.mp3', 'https://e.com/a.lrc', '')).rejects.toThrow('时间戳')
})

it('groups chapters by book and retains unnamed legacy imports', async () => {
  vi.stubGlobal('fetch', vi.fn().mockImplementation(() => Promise.resolve(new Response('[00:01.00]Hello there.'))))
  const first = await loadRemoteLesson('https://e.com/a.mp3', 'https://e.com/a.lrc', '初次见面', '英语故事', '第一章')
  expect(first.title).toBe('初次见面')
  expect(first.bookName).toBe('英语故事')
  expect(first.chapterName).toBe('第一章')
  const second = await loadRemoteLesson('https://e.com/b.mp3', 'https://e.com/b.lrc', '第二章', '英语故事')
  const third = await loadRemoteLesson('https://e.com/c.mp3', 'https://e.com/c.lrc', '第一课', '日常对话')
  const legacy = { ...first, id: 'remote-legacy', bookName: undefined }
  const groups = groupRemoteBooks([first, second, third, legacy])
  expect(groups.map(b => [b.id, b.name, b.lessons.length])).toEqual([[5, '英语故事', 2], [6, '日常对话', 1], [7, '远程课程', 1]])
  expect(validRemoteLessons([legacy])).toBe(true)
})
