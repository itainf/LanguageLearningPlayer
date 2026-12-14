import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { getOnlineCues, onlineBookId, validateOnlineSelection, type OnlineBook, type OnlineCourse, type OnlineSelection } from '../lib/online'
import { sourceSettings, type SourceSettings } from '../lib/sources'
import type { Book } from '../lib/materials'

export const useOnline = defineStore('online', () => {
  const settings = ref<SourceSettings>()
  const active = ref<OnlineSelection>()
  let candidate: { book: OnlineBook; course: OnlineCourse } | undefined

  async function initialize() {
    if (settings.value) return
    const response = await fetch('/config/sources.json', { cache: 'no-store', signal: AbortSignal.timeout(10000) })
    if (!response.ok) throw new Error('读取预置教材源失败')
    const presets = sourceSettings(await response.json())
    settings.value ??= presets
  }

  // Browsing another library must not replace the lesson being played.
  const books = computed<Book[]>(() => {
    if (!active.value) return []
    const { book, course, cues } = active.value
    return [{ id: onlineBookId(book.key, book.source), name: book.title, subtitle: '在线教材', lessons: [{ ...course, cues }] }]
  })
  function prepare(book: OnlineBook, course: OnlineCourse) {
    candidate = { book, course }
  }
  async function ensureCues(id: string) {
    const next = candidate
    if (next?.course.id !== id) {
      if (active.value?.course.id === id) return
      throw new Error('找不到在线课程')
    }
    const cues = await getOnlineCues(next.course)
    if (candidate === next) active.value = { ...next, cues }
  }
  function selection(id: string) {
    return active.value?.course.id === id ? active.value : undefined
  }
  function restore(data: OnlineSelection) {
    if (!validateOnlineSelection(data)) throw new Error('备份中的在线课程无效')
    candidate = undefined
    active.value = data
  }
  return { settings, initialize, books, prepare, ensureCues, selection, restore }
})
