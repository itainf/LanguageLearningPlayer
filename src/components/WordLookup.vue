<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { liveQuery } from 'dexie'
import { Bookmark, Volume2, X } from 'lucide-vue-next'
import { useStudySessionContext } from '../composables/useStudySession'
import { lookupLocal, type DictionaryEntry } from '../lib/dictionary'
import { db, savedWords, speakEnglish } from '../lib/vocabulary'

const { s, drawer, mobileTab, voice, suspendForLookup, hasTextSelection } = useStudySessionContext()
const card = ref<HTMLElement>(), anchor = ref<HTMLElement>()
const word = ref(''), entry = ref<DictionaryEntry | null>(null), message = ref('')
const loading = ref(false), saving = ref(false), touch = ref(false)
const saved = computed(() => savedWords.value.has(word.value))
const position = ref({ top: '0px', left: '0px' })
let showTimer: number, hideTimer: number, generation = 0
let resume: (() => void) | undefined
let speech: SpeechSynthesisUtterance | undefined
let press: PointerEvent | undefined
let sentence = ''
const subscription = liveQuery(() => db.words.toCollection().primaryKeys()).subscribe({
  next: keys => { savedWords.value = new Set(keys) },
  error: () => { savedWords.value = new Set() },
})

function cancelPending() {
  clearTimeout(showTimer)
  press = undefined
}
function stopSpeech() {
  if (!speech) return
  speech.onerror = null
  speech.onend = null
  speech = undefined
  window.speechSynthesis.cancel()
}
function close() {
  cancelPending()
  clearTimeout(hideTimer)
  generation++
  stopSpeech()
  anchor.value?.classList.remove('looking-up')
  anchor.value = undefined
  const restore = resume
  resume = undefined
  restore?.()
}
function place() {
  if (!anchor.value || !card.value || touch.value) return
  const rect = anchor.value.getBoundingClientRect()
  const { offsetWidth: width, offsetHeight: height } = card.value
  const x = Math.max(8, Math.min(innerWidth - width - 8, rect.left + (rect.width - width) / 2))
  const y = rect.top >= height + 16 ? rect.top - height - 8 : Math.min(rect.bottom + 8, innerHeight - height - 8)
  position.value = { left: x + 'px', top: Math.max(8, y) + 'px' }
}
async function open(el: HTMLElement, isTouch: boolean) {
  if (!s.wordLookup || drawer.value || !el.isConnected || hasTextSelection() || voice.recording || voice.pending) return
  const id = ++generation
  clearTimeout(hideTimer)
  stopSpeech()
  anchor.value?.classList.remove('looking-up')
  anchor.value = el
  el.classList.add('looking-up')
  word.value = el.dataset.word!
  sentence = el.closest('.cue-copy,.current-sentence,.revealed')?.textContent?.trim() || ''
  touch.value = isTouch
  entry.value = null
  message.value = ''
  loading.value = true
  saving.value = false
  if (s.pauseOnLookup) resume ??= suspendForLookup()
  await nextTick()
  if (id !== generation) return
  place()
  try {
    const result = await lookupLocal(word.value)
    if (id === generation) entry.value = result
  } catch {
    if (id === generation) message.value = '词库读取失败，请稍后重试。'
  } finally {
    if (id === generation) loading.value = false
  }
}
async function collect() {
  if (saving.value || saved.value) return
  const id = generation
  saving.value = true
  try {
    await db.words.add({ word: word.value, phonetic: entry.value?.phonetic ?? '', meaning: entry.value?.meaning ?? '',
      sentence, source: [s.book.name, s.lesson.title].join(' · '), note: '', created: Date.now(), mastered: false })
  } catch (err) {
    if (generation === id && !(err instanceof Error && err.name === 'ConstraintError')) message.value = '收藏失败，请检查浏览器存储权限。'
  } finally { if (id === generation) saving.value = false }
}
function speak() {
  stopSpeech()
  message.value = ''
  const failed = () => { message.value = '朗读失败，请检查浏览器英语语音。' }
  try {
    speech = speakEnglish(word.value, failed)
    speech.onend = () => { speech = undefined }
  } catch { failed() }
}
function target(event: Event) {
  return event.target instanceof HTMLElement ? event.target.closest<HTMLElement>('[data-word]') : null
}
function hover(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || event.buttons || touch.value && anchor.value) return
  const el = target(event)
  if (!el) return
  clearTimeout(showTimer)
  clearTimeout(hideTimer)
  if (el === anchor.value) return
  showTimer = window.setTimeout(() => open(el, false), 300)
}
function keepOpen() {
  clearTimeout(hideTimer)
  cancelPending()
}
function leave() {
  if (touch.value && anchor.value) return
  clearTimeout(hideTimer)
  hideTimer = window.setTimeout(close, 200)
}
function out(event: PointerEvent) {
  if (event.pointerType !== 'mouse' || !target(event)) return
  cancelPending()
  if (anchor.value) leave()
}
function down(event: PointerEvent) {
  close()
  const el = target(event)
  if (!el || event.pointerType === 'mouse' || !event.isPrimary) return
  press = event
  showTimer = window.setTimeout(() => open(el, true), 450)
}
function move(event: PointerEvent) {
  if (press && Math.hypot(event.clientX - press.clientX, event.clientY - press.clientY) > 10) cancelPending()
}
function blockLongPress(event: Event) {
  if (touch.value && anchor.value) {
    if (event.cancelable) event.preventDefault()
    event.stopPropagation()
  }
}
function scroll(event: Event) {
  if (event.target instanceof Node && card.value?.contains(event.target)) return
  close()
}
function escape(event: KeyboardEvent) {
  if (event.key === 'Escape') close()
}
watch([() => s.lesson.id, () => s.mode, () => s.layout, () => s.wordLookup, drawer, mobileTab, () => voice.recording], close)
watch(() => s.cue, () => {
  if (anchor.value && !anchor.value.closest('.subtitle-row')) close()
})
const observer = new ResizeObserver(place)
watch(card, el => { observer.disconnect(); if (el) observer.observe(el) })
onMounted(() => {
  window.addEventListener('scroll', scroll, true)
  window.addEventListener('resize', close)
  window.addEventListener('keydown', escape)
})
onUnmounted(() => {
  resume = undefined
  close()
  observer.disconnect()
  subscription.unsubscribe()
  window.removeEventListener('scroll', scroll, true)
  window.removeEventListener('resize', close)
  window.removeEventListener('keydown', escape)
})
</script>
<template>
  <div class="study-grid" @pointerover="hover" @pointerout="out" @pointerdown="down" @pointermove="move"
    @pointerup="cancelPending" @pointercancel="cancelPending" @touchend.capture="blockLongPress" @click.capture="blockLongPress"
    @contextmenu="target($event) && $event.pointerType !== 'mouse' && $event.preventDefault()">
    <slot />
  </div>
  <Teleport to="body">
    <div v-if="anchor && touch" class="lookup-shade" @pointerdown.prevent="close"></div>
    <section v-if="anchor" ref="card" class="lookup-card" :class="{ sheet: touch }" :style="touch ? undefined : position"
      role="dialog" aria-label="单词释义" @pointerenter="keepOpen" @pointerleave="leave">
      <div class="lookup-title">
        <strong>{{ word }}</strong>
        <button aria-label="朗读单词" @click="speak"><Volume2 :size="18"/></button>
        <button aria-label="关闭查词" @click="close"><X :size="17"/></button>
      </div>
      <p v-if="entry?.phonetic" class="phonetic">/{{ entry.phonetic }}/</p>
      <p class="meaning" aria-live="polite">{{ loading ? '正在查词…' : entry?.meaning || (message ? '' : '本地词库未收录，可收藏后补充释义。') }}</p>
      <p v-if="message" role="alert" class="error-text">{{ message }}</p>
      <button class="collect" :disabled="saved || saving || loading" @click="collect">
        <Bookmark :size="16" :fill="saved ? 'currentColor' : 'none'"/>{{ saved ? '已加入生词本' : saving ? '正在保存…' : '加入生词本' }}
      </button>
    </section>
  </Teleport>
</template>
<style scoped>
.lookup-card,.lookup-shade{position:fixed;z-index:100;background:var(--color-panel);color:var(--color-ink)}
.lookup-shade{inset:0;background:#06081966;touch-action:none}
.lookup-card{width:min(290px,calc(100vw - 16px));padding:14px 16px;border-radius:14px;border:1px solid var(--line);box-shadow:0 12px 42px #07052330;max-height:calc(100dvh - 16px);overflow:auto;overscroll-behavior:contain;text-align:left}
.lookup-card.sheet{inset:auto 0 0;width:100%;border-radius:20px 20px 0 0;padding:18px 20px calc(20px + env(safe-area-inset-bottom));max-height:72dvh}
.lookup-title,.lookup-card button{display:flex;align-items:center;gap:8px}
.lookup-title strong{font-size:21px;overflow-wrap:anywhere;margin-right:auto}
.lookup-card button{justify-content:center;color:var(--color-muted);min-width:32px;min-height:32px;border-radius:8px}
.lookup-card button:hover,.lookup-card .collect{color:var(--color-accent);background:color-mix(in srgb,var(--color-accent) 11%,transparent)}
.phonetic{color:var(--color-muted);font-size:14px}
.meaning{white-space:pre-line;overflow-wrap:anywhere;line-height:1.65;font-size:14px;margin:10px 0 14px;max-height:28dvh;overflow:auto}
.lookup-card .collect{width:100%;font-size:13px;min-height:36px;font-weight:600}
.lookup-card .collect:disabled{opacity:1}
.lookup-card.sheet button{min-height:44px;min-width:44px}
</style>
