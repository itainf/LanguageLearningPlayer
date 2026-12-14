<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch, nextTick, useId } from 'vue'
import Dexie, { type Table } from 'dexie'
import { Download, Pencil, Plus, Trash2, Volume2, LoaderCircle } from 'lucide-vue-next'
import { lookupLocal, cleanLookupWord } from '../lib/dictionary'
const props = defineProps<{ source: string; sentence: string; selectedWord?: string }>()
interface Word { word: string; phonetic: string; meaning: string; note: string; source: string; sentence: string; mastered: boolean; created: number }
const db = new Dexie('language-player-vocabulary') as Dexie & { words: Table<Word, string> }
db.version(1).stores({ words: 'word,created,mastered' })
const words = ref<Word[]>([]), query = ref(''), filter = ref('all'), error = ref(''), editing = ref(false), original = ref('')
const blank = (): Word => ({ word: '', phonetic: '', meaning: '', note: '', source: props.source, sentence: props.sentence, mastered: false, created: Date.now() })
const form = ref(blank())
const editorId = useId()
const editorSelector = (word: string) => '#' + CSS.escape(editorTarget(word))
const editorTarget = (word: string) => `${editorId}-word-${encodeURIComponent(word)}`
const speakingWord = ref('')
const lookupBusy = ref(false), lookupNotice = ref(''), pronunciationBusy = ref(false)
let speechOwned = false
function stopPronunciation() { if (speechOwned) { window.speechSynthesis?.cancel(); speechOwned = false } }
let lookupRequest = 0
function invalidateLookup() { ++lookupRequest; speakingWord.value = ''; pronunciationBusy.value = false; lookupBusy.value = false; lookupNotice.value = ''; stopPronunciation() }
async function lookup() {
  const word = cleanLookupWord(form.value.word), request = ++lookupRequest
  if (!word) { lookupNotice.value = '请输入英文单词。'; return }
  const before = { phonetic: form.value.phonetic, meaning: form.value.meaning }
  lookupBusy.value = true; lookupNotice.value = ''
  try {
    const entry = await lookupLocal(word)
    if (request !== lookupRequest || cleanLookupWord(form.value.word) !== word) return
    if (entry) {
      if (form.value.phonetic === before.phonetic) form.value.phonetic = entry.phonetic
      if (form.value.meaning === before.meaning) form.value.meaning = entry.meaning
      lookupNotice.value = '来自 ECDICT 本地词库，可修改后保存。'
    } else lookupNotice.value = '本地词库未收录，请手动填写音标和释义。'
  } catch (e) { if (request === lookupRequest) lookupNotice.value = e instanceof Error ? e.message : '查词失败，请重试。' }
  finally { if (request === lookupRequest) lookupBusy.value = false }
}
function speakLocally(word: string, request: number) {
  if (!('speechSynthesis' in window)) { lookupNotice.value = '当前浏览器不支持英语朗读。'; return }
  const voices = window.speechSynthesis.getVoices().filter(v => /^en[-_]/i.test(v.lang))
  const utterance = new SpeechSynthesisUtterance(word)
  utterance.lang = 'en-GB'
  utterance.voice = voices.find(v => v.lang === 'en-GB') || voices[0] || null
  utterance.rate = .85
  utterance.onerror = () => { if (request === lookupRequest) lookupNotice.value = '浏览器朗读失败，请检查系统是否安装英语语音，然后重试。' }
  speechOwned = true; window.speechSynthesis.speak(utterance)
  lookupNotice.value = '正在使用浏览器英语朗读（合成语音）。'
}
function pronounce(savedWord?: string) {
  const word = cleanLookupWord(savedWord ?? form.value.word), request = ++lookupRequest
  if (!word) return
  stopPronunciation(); lookupBusy.value = false; speakingWord.value = savedWord || ''; lookupNotice.value = ''
  try { speakLocally(word, request) }
  catch { lookupNotice.value = '浏览器朗读失败，请检查英语语音设置后重试。' }
}
watch(() => form.value.word, () => invalidateLookup(), { flush: 'sync' })
watch(() => props.selectedWord, word => { if (word) { edit(); form.value.word = word; void lookup() } }, { immediate: true })
onUnmounted(() => { ++lookupRequest; stopPronunciation() })
const shown = computed(() => words.value.filter(w => (filter.value === 'all' || w.mastered === (filter.value === 'mastered')) && `${w.word} ${w.meaning} ${w.source}`.toLowerCase().includes(query.value.toLowerCase())))
async function load() { try { words.value = await db.words.orderBy('created').reverse().toArray() } catch { error.value = '生词本读取失败，请检查浏览器存储权限。' } }
onMounted(load)
function edit(word?: Word) { invalidateLookup(); original.value = word?.word || ''; form.value = word ? { ...word } : blank(); editing.value = true; error.value = ''; nextTick(() => document.querySelector<HTMLInputElement>('.vocabulary-form input')?.focus({ preventScroll: true })) }
async function save() {
  const word = form.value.word.trim().toLowerCase()
  if (!word) { error.value = '请输入单词。'; return }
  try {
    if (word !== original.value && await db.words.get(word)) { error.value = '这个单词已在生词本中，请搜索后编辑。'; return }
    await db.transaction('rw', db.words, async () => { await db.words.put({ ...form.value, word }); if (original.value && original.value !== word) await db.words.delete(original.value) })
    editing.value = false; await load()
  } catch { error.value = '保存失败，请导出生词本后检查浏览器存储。' }
}
async function remove(word: Word) { if (!confirm(`删除生词“${word.word}”？`)) return; try { await db.words.delete(word.word); await load() } catch { error.value = '删除失败，请重试。' } }
async function toggle(word: Word) { try { await db.words.put({ ...word, mastered: !word.mastered }); await load() } catch { error.value = '更新失败，请重试。' } }
function backup() { const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, words: words.value }, null, 2)], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = 'vocabulary.json'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000) }
async function restore(e: Event) {
  const input = e.target as HTMLInputElement, file = input.files?.[0]; if (!file) return
  try {
    if (file.size > 10 * 1024 * 1024) throw Error('文件过大')
    const data = JSON.parse(await file.text())
    if (data.version !== 1 || !Array.isArray(data.words) || !data.words.every((w: Word) => w && typeof w.word === 'string' && w.word.trim() && ['phonetic','meaning','note','source','sentence'].every(k => typeof (w as unknown as Record<string, unknown>)[k] === 'string') && typeof w.mastered === 'boolean' && Number.isFinite(w.created))) throw Error('备份格式无效')
    await db.words.bulkPut(data.words.map((w: Word) => ({ ...w, word: w.word.trim().toLowerCase() }))); await load(); error.value = ''
  } catch { error.value = '导入失败，请选择有效的生词本备份。' }
  input.value = ''
}
</script>
<template>
  <section class="vocabulary-panel">
    <div class="flex items-center justify-between gap-2"><span class="subtle">共 {{ words.length }} 个生词</span><button class="primary-button" @click="edit()"><Plus :size="15" />添加生词</button></div>
    <Teleport v-if="editing" :to="original ? editorSelector(original) : 'body'" :disabled="!original">
    <form class="vocabulary-form" @submit.prevent="save">
      <label>单词<input v-model="form.word" aria-label="生词单词" required maxlength="100" autofocus @keydown.enter.prevent="lookup"></label>
      <div class="flex flex-wrap gap-2"><button type="button" class="secondary-button" :disabled="lookupBusy" @click="lookup">{{ lookupBusy ? '查询中…' : '免费查词' }}</button><button type="button" class="text-button" :disabled="pronunciationBusy" @click="pronounce()">{{ pronunciationBusy ? '加载发音…' : '听发音' }}</button></div>
      <p v-if="lookupNotice && !speakingWord" class="subtle" role="status">{{ lookupNotice }}</p>
      <label>音标<input v-model="form.phonetic" aria-label="生词音标" maxlength="200"></label>
      <label>中文释义<input v-model="form.meaning" aria-label="生词中文释义" maxlength="2000"></label>
      <label>备注<textarea v-model="form.note" maxlength="2000" /></label>
      <p class="subtle">{{ original ? '保留该生词原有的课程和原句来源。' : '记录当前课程和原句作为来源。' }}</p>
      <p v-if="error" class="error-text" role="alert">{{ error }}</p>
      <div class="flex gap-2"><button class="primary-button" type="submit">保存生词</button><button type="button" class="text-button" @click="editing = false">取消</button></div>
    </form>
    </Teleport>
    <p class="dictionary-credit subtle">音标与中文释义：<a href="https://github.com/skywind3000/ECDICT" target="_blank" rel="noopener">ECDICT</a> · 发音：浏览器英语朗读</p>
    <div class="vocabulary-search"><input v-model="query" aria-label="搜索生词" placeholder="搜索单词、释义或课程"><select v-model="filter" aria-label="生词状态"><option value="all">全部</option><option value="learning">待学习</option><option value="mastered">已掌握</option></select></div>
    <p v-if="error && !editing" class="error-text" role="alert">{{ error }}</p>
    <p v-if="!shown.length" class="drawer-note">{{ words.length ? '没有匹配的生词。' : '还没有生词，点击“添加生词”开始记录。' }}</p>
    <article v-for="word in shown" :key="word.word" class="vocabulary-card">
      <div class="flex items-center gap-2"><strong>{{ word.word }}</strong><button class="icon-button" :aria-label="`发音 ${word.word}`" :title="`播放 ${word.word} 的发音`" :aria-busy="pronunciationBusy && speakingWord === word.word" @click="pronounce(word.word)"><LoaderCircle v-if="pronunciationBusy && speakingWord === word.word" :size="16" class="pronunciation-spinner" /><Volume2 v-else :size="16" /></button><button class="icon-button" :aria-label="`编辑生词 ${word.word}`" @click="edit(word)"><Pencil :size="14" /></button><button class="icon-button" :aria-label="`删除生词 ${word.word}`" @click="remove(word)"><Trash2 :size="14" /></button></div>
      <div :id="editorTarget(word.word)" class="inline-word-editor"></div>
      <p v-if="speakingWord === word.word && lookupNotice" class="subtle word-pronunciation" role="status">{{ lookupNotice }}</p>
      <p class="subtle">{{ word.phonetic }}</p><p>{{ word.meaning || '暂无释义' }}</p><p v-if="word.note" class="subtle">{{ word.note }}</p>
      <details><summary>来源原句</summary><p>{{ word.sentence }}</p><p class="subtle">{{ word.source }}</p></details>
      <button class="text-button" :aria-pressed="word.mastered" @click="toggle(word)">{{ word.mastered ? '✓ 已掌握' : '标记已掌握' }}</button>
    </article>
    <div class="vocabulary-backup flex flex-wrap gap-2"><button class="text-button" @click="backup"><Download :size="14" />导出生词本</button><label class="text-button">导入生词本<input type="file" accept=".json,application/json" hidden @change="restore"></label></div>
  </section>
</template>
