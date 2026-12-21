import { computed, nextTick, onMounted, onUnmounted, ref, watch, reactive, inject, provide, type InjectionKey } from 'vue'
import { preparePcmAudio, type PreparedPcm } from '../lib/pcmAudio'
import { sentenceEnd, seekForPlayback } from '../lib/playback'
import { useMobileLayout } from './useMobileLayout'
import { useRecording } from './useRecording'
import { useStudy } from '../stores/study'
import { cueIndex, formatTime, normalizeWord, dictationTokens } from '../lib/materials'
import type { Lesson } from '../lib/materials'

// Created once by App; child views share the same media elements and study state.
export function useStudySession() {
  const s = useStudy()
  const { isMobile, keyboardOpen, mobileTab } = useMobileLayout()
  const audio = ref<HTMLAudioElement>(), drawer = ref(false), drawerClose = ref<HTMLButtonElement>(), courseButton = ref<HTMLButtonElement>()
  const selectedWord = ref(''), selectedSentence = ref('')
  function hasTextSelection(): boolean { return !!window.getSelection()?.toString().trim() }
  function selectWord(event: MouseEvent) {
    const target = event.target as Element
    if (!target.closest('.cue-copy,.current-sentence,.revealed')) return
    const selection = window.getSelection(), word = selection?.toString().trim() || ''
    if (!/^[a-zA-Z][a-zA-Z’'-]{0,49}$/.test(word) || !selection?.anchorNode || !target.closest('.subtitle-row,.current-sentence,.revealed')?.contains(selection.anchorNode)) return
    selectedSentence.value = target.closest('.subtitle-row,.current-sentence,.revealed')?.textContent || ''
    selectedWord.value = ''; activePanel.value = 'vocabulary'; drawer.value = true
    nextTick(() => { selectedWord.value = word; setTimeout(() => window.getSelection()?.removeAllRanges(), 0) })
  }
  const activePanel = ref<'courses' | 'vocabulary' | 'settings'>('courses')
  function togglePanel(panel: 'courses' | 'vocabulary' | 'settings') {
    if (drawer.value && activePanel.value === panel) { closeDrawer(); return }
    if (panel === 'courses') { void openDrawer(); return }
    activePanel.value = panel; drawer.value = true; nextTick(() => drawerClose.value?.focus())
  }
  const editingLesson = ref<Lesson | null>(null), editError = ref('')
  const librarySource = ref<'online' | 'custom'>('online'), selectingOnline = ref(false), onlineError = ref('')
  const drawerBooks = computed(() => s.books.filter(b => b.id >= 5))
  const pickerChapter = ref('')
  const pickerBook = ref(1), page = ref(0), mistakesOnly = ref(false)
  const playing = ref(false), duration = ref(0), message = ref(''), audioError = ref(''), checked = ref(false), revealed = ref(false)
  const fileInput = ref<HTMLInputElement>(), inputEls = ref<HTMLInputElement[]>([]), transcript = ref<HTMLElement>()
  const current = computed(() => s.lesson.cues[s.cue]!), punctuatedTokens = computed(() => dictationTokens(current.value?.text || '')), tokens = computed(() => punctuatedTokens.value.map(t => t.word))
  const draftBucket = computed(() => s.mode === 'recite' ? s.recitation.drafts! : s.drafts)
  const answer = computed(() => draftBucket.value[s.key()] || tokens.value.map(() => ''))
  const isDone = computed(() => s.completed.includes(s.key()))
  const correct = computed(() => tokens.value.filter((word, i) => normalizeWord(word) === normalizeWord(answer.value[i] || '')).length)
  const passed = computed(() => checked.value && correct.value === tokens.value.length)
  const lessonCompleted = computed(() => s.lesson.cues.filter((c, i) => c.body && s.completed.includes(s.key(i))).length)
  const bodyCount = computed(() => s.lesson.cues.filter(c => c.body).length)
  const selectedBook = computed(() => s.books.find(b => b.id === pickerBook.value) || s.book)
  const chapterNames = computed(() => [...new Set(selectedBook.value.lessons.map(l => l.chapterName || '未分章'))])
  const chapterLessons = computed(() => pickerBook.value >= 5 && pickerChapter.value ? selectedBook.value.lessons.filter(l => (l.chapterName || '未分章') === pickerChapter.value) : selectedBook.value.lessons)
  const visibleLessons = computed(() => chapterLessons.value.slice(page.value * 12, page.value * 12 + 12))
  watch(pickerBook, () => { pickerChapter.value = ''; page.value = 0 }, { flush: 'sync' })
  const reciteRevealed = ref(false), reciteReview = ref(false)
  const reciteCompleted = computed(() => s.lesson.cues.filter((c,i) => c.body && s.recitation.mastered.includes(s.key(i))).length)
  function reciteEligible(i: number) { return s.mode !== 'recite' || !reciteReview.value || s.recitation.difficult.includes(s.key(i)) }
  function markRecitation(mastered: boolean) {
    const key = s.key()
    s.recitation.mastered = s.recitation.mastered.filter(k => k !== key)
    s.recitation.difficult = s.recitation.difficult.filter(k => k !== key)
    if (mastered) s.recitation.mastered.push(key); else s.recitation.difficult.push(key)
    s.save()
    if (canNext.value) step(1, false)
    else { reciteRevealed.value = false; message.value = mastered ? '本轮已到最后一句，掌握情况已保存。' : '已标记为还不熟，可以稍后复习。' }
  }
  function setReciteReview() {
    const first = s.lesson.cues.findIndex((c,i) => c.body && reciteEligible(i))
    if (first >= 0) void jump(first)
    else message.value = '本课没有标记为还不熟的句子。'
  }
  function resetRecitation() {
    if (!confirm('重置本课背诵记录？听写和录音记录会保留。')) return
    const prefix = s.lesson.id + ':'
    s.recitation.drafts = Object.fromEntries(Object.entries(s.recitation.drafts || {}).filter(([k]) => !k.startsWith(prefix)))
    s.recitation.mastered = s.recitation.mastered.filter(k => !k.startsWith(prefix))
    s.recitation.difficult = s.recitation.difficult.filter(k => !k.startsWith(prefix))
    reciteReview.value = false; reciteRevealed.value = false
    void jump(Math.max(0,s.lesson.cues.findIndex(c => c.body))); s.save()
  }
  const shownCues = computed(() => s.lesson.cues.map((cue, i) => ({ ...cue, i })).filter(c => s.mode === 'learn' || c.body).filter(c => reciteEligible(c.i)).filter(c => s.mode === 'recite' || !mistakesOnly.value || s.mistakes.includes(s.key(c.i))))
  const compareKey = ref(''), sentencePlayback = ref(false)
  const playbackSource = ref(s.lesson.audio), pcmReady = ref(false), preparingAudio = ref(false), precisionNotice = ref('')
  const protectedStarts = ref<number[]>([]), protectedEnds = ref<number[]>([])
  const playbackCues = computed(() => s.lesson.cues.map((cue, i) => ({ ...cue, start: protectedStarts.value[i] ?? cue.start, end: protectedEnds.value[i] })))
  const currentStart = computed(() => playbackCues.value[s.cue]?.start ?? 0)
  let pcmUrl = '', pcmSource = '', pcmTask: Promise<PreparedPcm> | null = null
  function releasePcm() { if (pcmUrl) URL.revokeObjectURL(pcmUrl); pcmUrl = ''; pcmSource = ''; pcmTask = null; pcmReady.value = false; protectedStarts.value = []; protectedEnds.value = [] }
  async function ensurePreciseSource(id: string, request: number) {
    if (pcmReady.value) return
    const original = s.lesson.audio
    preparingAudio.value = true
    try {
      if (!pcmTask || pcmSource !== original) { pcmSource = original; pcmTask = preparePcmAudio(original, s.lesson.cues.map(c => c.start)) }
      const task = pcmTask, prepared = await task, url = prepared.url
      if (pcmTask !== task || id !== s.key()) { if (url !== pcmUrl) URL.revokeObjectURL(url); return }
      pcmUrl = url
      if (request !== playRequest) return
      protectedStarts.value = prepared.starts; protectedEnds.value = prepared.ends; playbackSource.value = url; pcmReady.value = true
      const corrected = prepared.starts.filter((start, i) => start < s.lesson.cues[i]!.start - .005).length
      precisionNotice.value = `已解码为精确定位音频${corrected ? ` · 已依据相邻停顿保护 ${corrected} 处句首` : ''}，原字幕保留。`
      await nextTick()
    } catch { if (id === s.key()) { pcmTask = null; precisionNotice.value = '精确定位准备失败，当前使用原 MP3；请检查音频文件及跨域读取权限。' } }
    finally { preparingAudio.value = false }
  }
  watch(() => s.lesson.audio, source => { ++playRequest; releasePcm(); playbackSource.value = source; precisionNotice.value = '' })
  
  const voice = reactive(useRecording(computed(() => s.key()), computed(() => s.mode === 'shadow'), () => `${s.lesson.title}-句${s.cue + 1}`, () => { compareKey.value = ''; pause() }))
  async function compareRecording() {
    const id = s.key()
    await voice.stopCapture()
    if (!voice.saved || s.key() !== id || s.mode !== 'shadow') return
    compareKey.value = id
    await play(true, true)
  }
  function finishComparison() {
    if (compareKey.value && compareKey.value === s.key()) { compareKey.value = ''; void voice.playSaved() }
  }
  const resultClass = (i: number) => !checked.value ? '' : normalizeWord(answer.value[i] || '') === normalizeWord(tokens.value[i]!) ? 'good' : 'bad'
  let boundaryTimer: ReturnType<typeof setTimeout> | undefined, playRequest = 0
  let raf = 0, saveTimer: ReturnType<typeof setTimeout> | undefined
  function pause() { ++playRequest; clearTimeout(boundaryTimer); compareKey.value = ''; audio.value?.pause(); playing.value = false }
  function suspendForLookup() {
    const player = audio.value, request = playRequest
    if (!player || player.paused || player.ended) return
    player.pause()
    return () => {
      if (player === audio.value && request === playRequest && player.paused && !player.ended)
        void player.play().catch(() => { if (request === playRequest) audioError.value = '请点击播放继续。' })
    }
  }
  function persistSoon() { clearTimeout(saveTimer); saveTimer = setTimeout(() => s.save(), 400) }
  function endTime() { return sentenceEnd(playbackCues.value, s.cue, duration.value) }
  function scheduleBoundary() {
    clearTimeout(boundaryTimer)
    const a = audio.value
    if (!a || a.paused || (s.mode === 'learn' && !s.loop && !sentencePlayback.value)) return
    const remaining = endTime() - a.currentTime
    if (endTime() <= currentStart.value) return
    boundaryTimer = setTimeout(() => {
      if (!a.paused && a.currentTime >= endTime() - .004) finishSentence()
      else scheduleBoundary()
    }, Math.max(4, Math.min(50, remaining / a.playbackRate * 1000 - 8)))
  }
  function finishSentence() {
    const a = audio.value
    if (!a || a.paused) return
    clearTimeout(boundaryTimer)
    if (s.mode !== 'learn' || !s.loop) {
      a.pause(); s.time = currentStart.value; a.currentTime = s.time; s.save()
      message.value = s.mode === 'shadow' ? '原音播放完毕，现在轮到你跟读；读完后进入下一句。' : s.mode === 'dictate' ? '本句播放完毕，请输入听到的单词。' : '本句播放完毕。'
      finishComparison()
    } else { a.currentTime = currentStart.value; s.time = a.currentTime; scheduleBoundary() }
  }
  function tick() {
    const a = audio.value
    if (!a || a.paused) return
    const end = endTime()
    if (end > 0 && a.currentTime >= end && (s.mode !== 'learn' || s.loop || sentencePlayback.value)) {
      finishSentence()
    } else {
      s.time = a.currentTime
      if (s.mode === 'learn' && !s.loop && !sentencePlayback.value) { const index = cueIndex(playbackCues.value, a.currentTime); if (index >= 0 && index !== s.cue) s.cue = index }
    }
    if (!a.paused) raf = requestAnimationFrame(tick)
  }
  async function play(restart = false, comparison = false) {
    const id = s.key(), request = ++playRequest
    if (!comparison) compareKey.value = ''
    await voice.stopCapture(); voice.stopPlayback()
    if (!audio.value || s.key() !== id || request !== playRequest) return
    audioError.value = ''
    await ensurePreciseSource(id, request)
    if (request !== playRequest || s.key() !== id || !audio.value) return
    const a = audio.value
    sentencePlayback.value = restart || s.mode !== 'learn'
    try {
      if (restart || s.mode !== 'learn' || (pcmReady.value && Math.abs(a.currentTime - s.time) > .01)) { const target = restart || s.mode !== 'learn' ? currentStart.value : s.time; a.pause(); await seekForPlayback(a, target) }
      if (request !== playRequest || s.key() !== id || a !== audio.value) return
      await a.play()
    } catch { if (request === playRequest) { compareKey.value = ''; audioError.value = '音频播放或定位失败，请检查音频链接后重试。' } }
  }
  
  function onEnded() {
    const comparing = compareKey.value === s.key()
    pause()
    if (s.mode !== 'learn') { s.time = currentStart.value; if (audio.value) audio.value.currentTime = s.time; message.value = s.mode === 'shadow' ? '原音播放完毕，现在轮到你跟读。' : s.mode === 'recite' ? '本句播放完毕，请尝试背诵。' : '本句播放完毕，请输入听到的单词。'; s.save() }
    if (comparing) void voice.playSaved()
  }
  function shadowShortcut(e: KeyboardEvent) {
    if (s.mode !== 'shadow' || voice.recording || voice.pending || drawer.value || e.repeat || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || (e.target instanceof Element && e.target.closest('input,select,textarea,button,a,[contenteditable=true]'))) return
    if (e.key === ' ') { e.preventDefault(); if (playing.value) pause(); else void play(true) }
    if (e.key === 'Enter') { e.preventDefault(); if (canNext.value) step(1, true) }
  }
  function onPlay() { playing.value = true; scheduleBoundary(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick) }
  function onPause() { clearTimeout(boundaryTimer); playing.value = false; cancelAnimationFrame(raf); s.save() }
  async function jump(i: number, autoplay = false) {
    const wasTyping = document.activeElement?.classList.contains('word-input')
    if (isMobile.value && mobileTab.value === 'subtitles' && s.mode !== 'learn') mobileTab.value = 'practice'
    pause(); s.cue = Math.max(0, Math.min(s.lesson.cues.length - 1, i)); s.time = currentStart.value
    if (audio.value && !autoplay) audio.value.currentTime = s.time
    if (s.mode === 'recite') s.recitation.positions[s.lesson.id] = s.cue
    s.save(); await nextTick(); if ((!isMobile.value || wasTyping) && (s.mode === 'dictate' || s.mode === 'recite')) inputEls.value[0]?.focus()
    if (autoplay) await play(true)
  }
  function step(delta: number, autoplay = s.mode === 'shadow') {
    let i = s.cue + delta
    while (i >= 0 && i < s.lesson.cues.length && s.mode !== 'learn' && (!s.lesson.cues[i]!.body || !reciteEligible(i))) i += delta
    if (i >= 0 && i < s.lesson.cues.length) void jump(i, autoplay)
  }
  const canPrev = computed(() => s.lesson.cues.some((c, i) => i < s.cue && (s.mode === 'learn' || c.body) && reciteEligible(i)))
  const canNext = computed(() => s.lesson.cues.some((c, i) => i > s.cue && (s.mode === 'learn' || c.body) && reciteEligible(i)))
  function setMode(mode: 'learn' | 'dictate' | 'shadow' | 'recite') {
    pause(); s.mode = mode; mistakesOnly.value = false
    if (!current.value) { s.save(); return }
    if (mode === 'recite') { reciteRevealed.value = false; const position = s.recitation.positions[s.lesson.id]; if (position !== undefined && s.lesson.cues[position]?.body) { void jump(position); return } }
    if (mode !== 'learn' && !current.value.body) void jump(Math.max(0, s.lesson.cues.findIndex(c => c.body)))
    else if (mode === 'dictate' && !isMobile.value) nextTick(() => inputEls.value[0]?.focus())
    s.save()
  }
  async function resetCurrentDictation() {
    if (!window.confirm(`重置《${s.lesson.title}》的听写？\n\n将清空本课所有输入、完成标记和错句记录，并回到正文第一句。\n其他课程和跟读录音保留。`)) return
    clearTimeout(saveTimer); pause(); await voice.stopCapture(); voice.stopPlayback()
    s.resetLessonDictation(); mistakesOnly.value = false; checked.value = false; revealed.value = false
    await jump(s.cue)
    message.value = '本课听写记录已清空，可以重新开始。'
  }
  async function clearCurrentSentence() {
    clearTimeout(saveTimer)
    const key = s.key()
    delete draftBucket.value[key]
    if (s.mode === 'recite') s.recitation.mastered = s.recitation.mastered.filter(item => item !== key)
    else s.completed = s.completed.filter(item => item !== key)
    checked.value = false
    s.save()
    await nextTick()
    message.value = '本句输入已清空。'
    inputEls.value[0]?.focus()
  }
  function updateWord(index: number, value: string) {
    const next = [...answer.value]; next[index] = value.slice(0, 200); draftBucket.value[s.key()] = next
    checked.value = false; message.value = ''; persistSoon()
  }
  function check() {
    if (!answer.value.some(w => w.trim())) { message.value = s.mode === 'recite' ? '先输入你记住的单词。' : '先输入你听到的单词。'; inputEls.value[0]?.focus(); return }
    checked.value = true
    if (s.mode === 'recite') {
      const key = s.key(), success = correct.value === tokens.value.length
      s.recitation.mastered = s.recitation.mastered.filter(k => k !== key)
      s.recitation.difficult = s.recitation.difficult.filter(k => k !== key)
      if (success) s.recitation.mastered.push(key); else s.recitation.difficult.push(key)
      message.value = success ? (canNext.value ? '默写正确！按 Enter 进入下一句。' : '默写正确！本句已完成。') : '红色下划线表示需要修改的单词，可使用提示后再试一次。'
      s.save(); return
    }
    if (correct.value === tokens.value.length) {
      if (!isDone.value) s.completed.push(s.key())
      s.mistakes = s.mistakes.filter(k => k !== s.key()); message.value = canNext.value ? '全部正确！按 Enter 进入下一句。' : '全部正确！本句已完成。'
    } else {
      if (!s.mistakes.includes(s.key())) s.mistakes.push(s.key())
      message.value = '红色下划线表示需要修改的单词，重听后再试一次。'
    }
    s.save()
  }
  function keydown(e: KeyboardEvent, i: number) {
    if (e.isComposing) return
    if (e.key === ' ') { e.preventDefault(); inputEls.value[i + 1]?.focus() }
    if (e.key === 'Backspace' && !answer.value[i] && i > 0) { e.preventDefault(); inputEls.value[i - 1]?.focus() }
    if (e.key === 'Enter') { e.preventDefault(); if (passed.value && canNext.value) step(1, s.mode !== 'recite'); else check() }
    if (e.ctrlKey && e.key === 'ArrowLeft') { e.preventDefault(); void play(true) }
  }
  function paste(e: ClipboardEvent, index: number) {
    const parts = e.clipboardData?.getData('text').trim().split(/\s+/) || []
    if (parts.length > 1) { e.preventDefault(); parts.slice(0, tokens.value.length - index).forEach((w, i) => updateWord(index + i, w)); inputEls.value[Math.min(index + parts.length, tokens.value.length - 1)]?.focus() }
  }
  function loaded() {
    const a = audio.value!; duration.value = a.duration; a.playbackRate = s.rate
    if (!pcmReady.value) a.currentTime = Math.min(s.time, Math.max(0, a.duration - .05))
  }
  function seek(e: Event) { const t = Number((e.target as HTMLInputElement).value); const i = cueIndex(playbackCues.value, t); if (s.mode !== 'learn' && i >= 0 && !s.lesson.cues[i]!.body) return; pause(); s.time = t; if (i >= 0) s.cue = i; if (audio.value) audio.value.currentTime = t; s.save() }
  function setLibrarySource(source: 'online' | 'custom') {
    librarySource.value = source; editingLesson.value = null; onlineError.value = ''
    if (source !== 'online') { pickerBook.value = drawerBooks.value[0]?.id ?? s.bookId; pickerChapter.value = ''; page.value = 0 }
  }
  async function chooseOnline(book: number, id: string) {
    if (selectingOnline.value) return
    selectingOnline.value = true; onlineError.value = ''; pause()
    try { await s.select(book, id); duration.value = 0; audioError.value = ''; mistakesOnly.value = false; closeDrawer() }
    catch (e) { onlineError.value = `课程加载失败：${e instanceof Error ? e.message : '请重试'}` }
    finally { selectingOnline.value = false }
  }
  async function openDrawer() { activePanel.value = 'courses'; librarySource.value = s.bookId >= 5 ? 'custom' : 'online'; onlineError.value = ''; pickerBook.value = s.bookId; pickerChapter.value = (s.bookId < 0 || s.bookId >= 5) ? (s.lesson.chapterName || '未分章') : ''; page.value = Math.floor(chapterLessons.value.findIndex(l => l.id === s.lesson.id) / 12); drawer.value = true; await nextTick(); drawerClose.value?.focus() }
  function closeDrawer() { editingLesson.value = null; drawer.value = false; nextTick(() => courseButton.value?.focus()) }
  watch(editingLesson, async lesson => { if (lesson) { await nextTick(); document.getElementById('edit-book')?.focus() } })
  function saveCourseNames(names: { bookName: string; chapterName: string; title: string }) {
    if (!editingLesson.value) return
    try {
      const id = editingLesson.value.id
      s.editRemote(id, names)
      const destination = s.books.find(b => b.lessons.some(l => l.id === id))!
      pickerBook.value = destination.id; pickerChapter.value = names.chapterName.trim() || '未分章'; page.value = Math.floor(chapterLessons.value.findIndex(l => l.id === id) / 12)
      editingLesson.value = null; editError.value = ''; message.value = '课程信息已保存。'
    } catch (e) { editError.value = e instanceof Error ? e.message : '保存失败' }
  }
  async function choose(id: string) {
    pause()
    try { await s.select(pickerBook.value, id); duration.value = 0; audioError.value = ''; closeDrawer() }
    catch (error) { message.value = error instanceof Error ? error.message : '字幕加载失败'; closeDrawer() }
  }
  async function importRemote(lesson: Lesson) { pause(); await s.addRemote(lesson); duration.value = 0; audioError.value = ''; mistakesOnly.value = false; closeDrawer() }
  function trapDrawer(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); closeDrawer(); return }
    if (e.key !== 'Tab' || window.innerWidth >= 1200) return
    const els = Array.from((e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('button:not(:disabled),select,input:not(:disabled),textarea,summary')).filter(el => el.getClientRects().length > 0)
    if (e.shiftKey && document.activeElement === els[0]) { e.preventDefault(); els.at(-1)?.focus() }
    if (!e.shiftKey && document.activeElement === els.at(-1)) { e.preventDefault(); els[0]?.focus() }
  }
  function exportBackup() { const url = URL.createObjectURL(new Blob([s.exportBackup()], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = `concept-learner-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); message.value = '学习记录已导出。' }
  async function importBackup(e: Event) {
    const file = (e.target as HTMLInputElement).files?.[0]; if (!file) return
    pause()
    try { if (file.size > 10 * 1024 * 1024) throw new Error('备份文件过大'); await s.importBackup(await file.text()); await nextTick(); if (audio.value?.readyState) loaded(); message.value = '学习记录已恢复。' } catch (error) { message.value = error instanceof Error ? error.message : '导入失败' }
    ;(e.target as HTMLInputElement).value = ''
  }
  function alignCurrentSubtitle() {
    const list = transcript.value
    const row = list?.querySelector<HTMLElement>('[aria-current="true"]')
    if (!list || !row || list.scrollHeight <= list.clientHeight) return
    if (isMobile.value && (mobileTab.value !== 'subtitles' || drawer.value)) return
    if (!isMobile.value && window.innerWidth <= 900) return
    const listRect = list.getBoundingClientRect(), rowRect = row.getBoundingClientRect()
    const rowTop = list.scrollTop + rowRect.top - listRect.top - list.clientTop
    const target = rowTop - Math.max(0, (list.clientHeight - rowRect.height) / 2)
    list.scrollTop = Math.max(0, Math.min(target, list.scrollHeight - list.clientHeight))
  }
  watch([() => s.cue, () => s.lesson.id, () => s.mode], () => { compareKey.value = '' })
  watch(() => s.cue, () => { checked.value = false; revealed.value = false; message.value = '' })
  watch([mobileTab, () => s.cue, () => s.layout, () => s.mode, () => s.hideUnfinished, () => s.completed.length, () => s.ready, shownCues], async () => { await nextTick(); alignCurrentSubtitle() })
  watch(transcript, (list, _, onCleanup) => {
    if (!list) return
    const observer = new ResizeObserver(alignCurrentSubtitle)
    observer.observe(list)
    onCleanup(() => observer.disconnect())
  })
  watch([() => s.cue, () => s.lesson.id, () => s.mode], () => { checked.value = false; message.value = ''; reciteRevealed.value = false })
  watch(() => s.lesson.id, () => { reciteReview.value = false; checked.value = false; revealed.value = false; message.value = ''; audioError.value = '' })
  watch(() => s.rate, () => { if (audio.value) audio.value.playbackRate = s.rate; scheduleBoundary(); s.save() })
  watch([() => s.recitation.showChinese, () => s.fontSize, () => s.theme, () => s.layout, () => s.hideUnfinished, () => s.loop], () => s.save())
  watch(() => s.fontSize, size => { document.documentElement.dataset.fontSize = size }, { immediate: true })
  watch(() => s.theme, theme => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#fcfcfd' : '#101725')
  }, { immediate: true })
  watch(() => s.loop, scheduleBoundary)
  function flush() { s.save(); void voice.stopCapture(); voice.stopPlayback() }
  onMounted(async () => { await s.load(); await nextTick(); if (audio.value?.readyState) loaded(); window.addEventListener('pagehide', flush); window.addEventListener('keydown', shadowShortcut) })
  onUnmounted(() => { pause(); releasePcm(); cancelAnimationFrame(raf); clearTimeout(saveTimer); window.removeEventListener('pagehide', flush); window.removeEventListener('keydown', shadowShortcut) })

  return {
    isMobile, keyboardOpen, mobileTab,
    s,
    audio,
    drawer,
    drawerClose,
    courseButton,
    selectedWord,
    selectedSentence,
    hasTextSelection,
    selectWord,
    activePanel,
    togglePanel,
    editingLesson,
    editError,
    librarySource,
    selectingOnline,
    onlineError,
    drawerBooks,
    pickerChapter,
    pickerBook,
    page,
    mistakesOnly,
    playing,
    duration,
    message,
    audioError,
    checked,
    revealed,
    fileInput,
    inputEls,
    transcript,
    current,
    punctuatedTokens,
    tokens,
    answer,
    correct,
    passed,
    lessonCompleted,
    bodyCount,
    selectedBook,
    chapterNames,
    chapterLessons,
    visibleLessons,
    reciteRevealed,
    reciteReview,
    reciteCompleted,
    reciteEligible,
    markRecitation,
    setReciteReview,
    resetRecitation,
    shownCues,
    playbackSource,
    preparingAudio,
    precisionNotice,
    voice,
    compareRecording,
    resultClass,
    pause,
    suspendForLookup,
    persistSoon,
    play,
    onEnded,
    onPlay,
    onPause,
    jump,
    step,
    canPrev,
    canNext,
    setMode,
    resetCurrentDictation,
    clearCurrentSentence,
    updateWord,
    check,
    keydown,
    paste,
    loaded,
    seek,
    setLibrarySource,
    chooseOnline,
    openDrawer,
    closeDrawer,
    saveCourseNames,
    choose,
    importRemote,
    trapDrawer,
    exportBackup,
    importBackup,
    formatTime,
  }
}

export type StudySession = ReturnType<typeof useStudySession>
const studySessionKey: InjectionKey<StudySession> = Symbol('study-session')
export function provideStudySession(session: StudySession) { provide(studySessionKey, session) }
export function useStudySessionContext(): StudySession {
  const session = inject(studySessionKey)
  if (!session) throw new Error('Study components must be mounted inside a study session')
  return session
}
