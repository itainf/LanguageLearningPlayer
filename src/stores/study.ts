import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import Dexie, { type Table } from 'dexie'
import type { Book, Lesson } from '../lib/materials'
import { useOnline } from './online'
import { sourceSettings, type SourceSettings } from '../lib/sources'
import type { OnlineSelection } from '../lib/online'
import { validRemoteLessons, groupRemoteBooks } from '../lib/remote'

interface Recitation { showChinese?: boolean; drafts?: Record<string, string[]>; mastered: string[]; difficult: string[]; positions: Record<string, number> }
interface Snapshot {
  wordLookup?: boolean
  pauseOnLookup?: boolean
  sourceSettings?: SourceSettings
  recitation?: Recitation;
  id: 'study'; version: 1; bookId: number; lessonId: string; mode: 'learn' | 'dictate' | 'shadow' | 'recite'; hideUnfinished: boolean;
  rate: number; loop: boolean; time: number; cue: number; drafts: Record<string, string[]>; completed: string[]; mistakes: string[]; remoteLessons?: Lesson[]; layout?: 'default' | 'focus'; theme?: 'dark' | 'light'; fontSize?: 'small' | 'medium' | 'large'; onlineSelection?: OnlineSelection
}
const db = new Dexie('concept-learner') as Dexie & { state: Table<Snapshot, string> }
db.version(1).stores({ state: 'id' })

export const useStudy = defineStore('study', () => {
  const wordLookup = ref(true), pauseOnLookup = ref(false)
  const online = useOnline()
  const remoteLessons = ref<Lesson[]>([])
  const emptyBook: Book = { id: 0, name: '', subtitle: '', lessons: [{ id: '', label: '', title: '', audio: '', cues: [] }] }
  const books = computed<Book[]>(() => [...groupRemoteBooks(remoteLessons.value), ...online.books])
  const bookId = ref(0), lessonId = ref('')
  const fontSize = ref<'small' | 'medium' | 'large'>('small')
  const theme = ref<'dark' | 'light'>('dark')
  const layout = ref<'default' | 'focus'>('default')
  const recitation = ref<Recitation>({ showChinese: true, drafts: {}, mastered: [], difficult: [], positions: {} })
  const mode = ref<'learn' | 'dictate' | 'shadow' | 'recite'>('learn'), hideUnfinished = ref(true), rate = ref(1), loop = ref(false)
  const time = ref(0), cue = ref(0), drafts = ref<Record<string, string[]>>({}), completed = ref<string[]>([]), mistakes = ref<string[]>([])
  const ready = ref(false), storageError = ref('')
  const book = computed(() => books.value.find(b => b.id === bookId.value) || emptyBook)
  const lesson = computed(() => book.value.lessons.find(l => l.id === lessonId.value) || book.value.lessons[0]!)
  const key = (i = cue.value) => `${lesson.value.id}:${i}`
  function snapshot(): Snapshot { return JSON.parse(JSON.stringify({ id: 'study', version: 1, wordLookup: wordLookup.value, pauseOnLookup: pauseOnLookup.value, sourceSettings: online.settings, recitation: recitation.value, onlineSelection: online.selection(lessonId.value), fontSize: fontSize.value, theme: theme.value, layout: layout.value, bookId: bookId.value, lessonId: lesson.value.id, mode: mode.value, hideUnfinished: hideUnfinished.value, rate: rate.value, loop: loop.value, time: time.value, cue: cue.value, drafts: drafts.value, completed: completed.value, mistakes: mistakes.value, remoteLessons: remoteLessons.value })) }
  async function ensureSubtitles(id: string) {
    if (id.startsWith('online-')) { await online.ensureCues(id); return }

  }
  async function apply(data: Snapshot) {
    const sources = data.sourceSettings === undefined ? undefined : sourceSettings(data.sourceSettings)
    const imported = data.remoteLessons ?? []
    if (!validRemoteLessons(imported)) throw new Error('备份中的远程课程无效')
    if (data.onlineSelection) online.restore(data.onlineSelection)
    if (data.bookId >= 1 && data.bookId <= 4) {
      const first = groupRemoteBooks(imported)[0]
      data = { ...data, bookId: first?.id ?? 0, lessonId: first?.lessons[0]?.id ?? '', cue: 0, time: 0 }
    }
    await ensureSubtitles(data.lessonId)
    const available: Book[] = [...groupRemoteBooks(imported), ...online.books]
    const b = data.bookId === 0 && data.lessonId === '' ? emptyBook : available.find(b => b.id === data.bookId), l = b?.lessons.find(l => l.id === data.lessonId)
    if (!b || !l || !Number.isFinite(data.time) || data.time < 0 || !Number.isInteger(data.cue) || data.cue < 0 || data.cue >= Math.max(1, l.cues.length) || !['learn', 'dictate', 'shadow', 'recite'].includes(data.mode) || typeof data.hideUnfinished !== 'boolean' || typeof data.loop !== 'boolean' || ![.5, .75, 1, 1.25, 1.5, 2].includes(data.rate)) throw new Error('备份中的课程或设置无效')
    if (!data.drafts || Array.isArray(data.drafts) || typeof data.drafts !== 'object' || !Object.entries(data.drafts).every(([k, v]) => k.length < 100 && Array.isArray(v) && v.length < 300 && v.every(w => typeof w === 'string' && w.length <= 200))) throw new Error('备份中的听写数据无效')
    if (![data.completed, data.mistakes].every(a => Array.isArray(a) && a.every(k => typeof k === 'string' && k.length < 100))) throw new Error('备份中的学习记录无效')
    if (data.layout !== undefined && !['default', 'focus'].includes(data.layout)) throw new Error('备份中的布局设置无效')
    if (data.theme !== undefined && !['dark', 'light'].includes(data.theme)) throw new Error('备份中的界面样式无效')
    if (data.fontSize !== undefined && !['small', 'medium', 'large'].includes(data.fontSize)) throw new Error('备份中的字号设置无效')
    if (data.recitation) {
      const r = data.recitation
      if (r.showChinese !== undefined && typeof r.showChinese !== 'boolean') throw new Error('背诵中文显示设置无效')
      if (r.drafts !== undefined && (!r.drafts || Array.isArray(r.drafts) || typeof r.drafts !== 'object' || !Object.entries(r.drafts).every(([k,v]) => k.length < 100 && Array.isArray(v) && v.length < 300 && v.every(w => typeof w === 'string' && w.length <= 200)))) throw new Error('默写记录无效')
      if (![r.mastered,r.difficult].every(a => Array.isArray(a) && a.every(k => typeof k === 'string' && k.length < 100)) || !r.positions || typeof r.positions !== 'object' || !Object.values(r.positions).every(i => Number.isInteger(i) && i >= 0)) throw new Error('背诵记录无效')
    }
    wordLookup.value = data.wordLookup !== false
    pauseOnLookup.value = data.pauseOnLookup === true
    if (sources) online.settings = sources
    recitation.value = data.recitation ? { ...data.recitation, showChinese: data.recitation.showChinese ?? true, drafts: data.recitation.drafts ?? {} } : { showChinese: true, drafts: {}, mastered: [], difficult: [], positions: {} }
    fontSize.value = data.fontSize ?? 'small'
    theme.value = data.theme ?? 'dark'
    layout.value = data.layout ?? 'default'
    remoteLessons.value = imported
    bookId.value = data.bookId; lessonId.value = data.lessonId; mode.value = data.mode; hideUnfinished.value = data.hideUnfinished
    rate.value = data.rate; loop.value = data.loop; time.value = data.time; cue.value = data.cue; drafts.value = data.drafts; completed.value = data.completed; mistakes.value = data.mistakes
  }
  let saving = Promise.resolve()
  function save() {
    if (!ready.value) return
    const data = snapshot()
    saving = saving.then(async () => { await db.state.put(data); storageError.value = '' }).catch(() => { storageError.value = '无法保存浏览器记录，请导出备份。' })
  }
  watch([() => online.settings, wordLookup, pauseOnLookup], save)
  async function load() {
    try { const data = await db.state.get('study'); if (data) await apply(data); else await ensureSubtitles(lessonId.value) }
    catch { storageError.value = '记录或字幕读取失败，请检查文件后重试。'; await ensureSubtitles(lessonId.value).catch(() => {}) }
    finally { ready.value = true }
  }
  let selection = 0
  async function select(b: number, id: string) {
    const request = ++selection
    await ensureSubtitles(id)
    if (request !== selection) return
    bookId.value = b; lessonId.value = id; cue.value = 0; time.value = 0
    if (mode.value !== 'learn') { const first = lesson.value.cues.findIndex(c => c.body); cue.value = Math.max(0, first); time.value = lesson.value.cues[cue.value]!.start }
    if (mode.value === 'recite') { const position = recitation.value.positions[id]; if (position !== undefined && lesson.value.cues[position]?.body) { cue.value = position; time.value = lesson.value.cues[position]!.start } }
    ready.value = true
    save()
  }
  async function addRemote(lesson: Lesson) {
    if (remoteLessons.value.length >= 200) throw new Error('最多保存 200 个远程课程。')
    remoteLessons.value.push(lesson)
    await select(books.value.find(b => b.lessons.some(l => l.id === lesson.id))!.id, lesson.id)
  }
  function editRemote(id: string, names: { bookName: string; chapterName: string; title: string }) {
    const index = remoteLessons.value.findIndex(l => l.id === id)
    if (index < 0) throw new Error('只能编辑自定义课程。')
    const bookName = names.bookName.trim() || '远程课程', chapterName = names.chapterName.trim() || '未分章', title = names.title.trim()
    if (!title || title.length > 200 || bookName.length > 100 || chapterName.length > 100) throw new Error('请填写课程名，书名和章节名最多 100 字，课程名最多 200 字。')
    const next = remoteLessons.value.map((l, i) => i === index ? { ...l, bookName, chapterName, title } : l)
    const activeBook = [...groupRemoteBooks(next), ...online.books].find(b => b.lessons.some(l => l.id === lessonId.value))!
    remoteLessons.value = next
    bookId.value = activeBook.id
    save()
  }
  function exportBackup() { return JSON.stringify(snapshot(), null, 2) }
  function resetLessonDictation() {
    const prefix = `${lesson.value.id}:`
    drafts.value = Object.fromEntries(Object.entries(drafts.value).filter(([key]) => !key.startsWith(prefix)))
    completed.value = completed.value.filter(key => !key.startsWith(prefix))
    mistakes.value = mistakes.value.filter(key => !key.startsWith(prefix))
    mode.value = 'dictate'; hideUnfinished.value = true
    cue.value = Math.max(0, lesson.value.cues.findIndex(c => c.body))
    time.value = lesson.value.cues[cue.value]!.start
    save()
  }
  async function importBackup(text: string) { const data = JSON.parse(text); if (data.version !== 1 || data.id !== 'study') throw new Error('不支持的备份格式'); await apply(data); save(); await saving }
  return { wordLookup, pauseOnLookup, recitation, resetLessonDictation, fontSize, theme, editRemote, layout, addRemote, books, bookId, lessonId, mode, hideUnfinished, rate, loop, time, cue, drafts, completed, mistakes, ready, storageError, book, lesson, key, select, save, load, exportBackup, importBackup }
})
