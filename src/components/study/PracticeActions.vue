<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { RotateCcw, Eye, MoreHorizontal, Check, X } from 'lucide-vue-next'
import { useStudySessionContext } from '../../composables/useStudySession'
const { s, checked, passed, canNext, play, step, check, revealed, reciteRevealed, reciteEligible, markRecitation, resetRecitation, resetCurrentDictation, clearCurrentSentence, message } = useStudySessionContext()
const reciting = computed(() => s.mode === 'recite')
const menu = ref<'more' | null>(null), trigger = ref<HTMLButtonElement>(), dialog = ref<HTMLElement>()
const position = ref({ top: '0px', left: '0px' }), finished = ref(false)
let previousOverflow = '', previousPaddingRight = ''
const primaryLabel = computed(() => finished.value ? '本课已完成' : passed.value ? (canNext.value ? '下一句 →' : '完成本课') : checked.value ? '再次核对' : reciting.value ? '核对默写' : '核对答案')
function primary() {
  if (!passed.value) { check(); return }
  if (canNext.value) step(1, !reciting.value)
  else { finished.value = true; message.value = '本课练习已完成，记录已保存在本机。' }
}
function closeMenu(restore = true) {
  menu.value = null
  if (restore) nextTick(() => trigger.value?.focus({ preventScroll: true }))
}
async function openMenu(kind: 'more', event: MouseEvent) {
  if (menu.value === kind) { closeMenu(); return }
  trigger.value = event.currentTarget as HTMLButtonElement
  menu.value = kind
  await nextTick()
  positionMenu()
  dialog.value?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true })
}
function positionMenu() {
  if (!menu.value || !trigger.value || !dialog.value || window.innerWidth <= 760) return
  const anchor = trigger.value.getBoundingClientRect(), popup = dialog.value.getBoundingClientRect()
  const spaceBelow = window.innerHeight - anchor.bottom - 8
  const top = spaceBelow >= popup.height ? anchor.bottom + 8 : anchor.top - popup.height - 8
  position.value = {
    top: `${Math.max(8, Math.min(top, window.innerHeight - popup.height - 8))}px`,
    left: `${Math.max(8, Math.min(anchor.left, document.documentElement.clientWidth - popup.width - 8))}px`,
  }
}
function restoreScroll() {
  document.body.style.overflow = previousOverflow
  document.body.style.paddingRight = previousPaddingRight
}
function run(action: () => unknown) { closeMenu(false); void action() }
function toggleOriginal() { if (reciting.value) reciteRevealed.value = !reciteRevealed.value; else revealed.value = !revealed.value }
function trap(e: KeyboardEvent) {
  if (e.key === 'Escape') { e.preventDefault(); closeMenu(); return }
  if (e.key !== 'Tab') return
  const buttons = Array.from(dialog.value?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') || [])
  if (e.shiftKey && document.activeElement === buttons[0]) { e.preventDefault(); buttons.at(-1)?.focus() }
  else if (!e.shiftKey && document.activeElement === buttons.at(-1)) { e.preventDefault(); buttons[0]?.focus() }
}
watch(menu, (value, old) => {
  if (value && !old) {
    previousOverflow = document.body.style.overflow
    previousPaddingRight = document.body.style.paddingRight
    const scrollbar = window.innerWidth - document.documentElement.clientWidth
    if (scrollbar > 0) document.body.style.paddingRight = `${parseFloat(getComputedStyle(document.body).paddingRight) + scrollbar}px`
    document.body.style.overflow = 'hidden'
    window.addEventListener('resize', positionMenu)
    window.addEventListener('scroll', positionMenu, true)
  }
  if (!value && old) {
    restoreScroll()
    window.removeEventListener('resize', positionMenu)
    window.removeEventListener('scroll', positionMenu, true)
  }
}, { flush: 'sync' })
watch([() => s.key(), () => s.mode], () => { closeMenu(false); finished.value = false })
watch(passed, () => { finished.value = false })
onUnmounted(() => { if (menu.value) restoreScroll(); window.removeEventListener('resize', positionMenu); window.removeEventListener('scroll', positionMenu, true) })
</script>
<template>
  <div class="study-actions compact-writing-actions">
    <div class="study-actions-secondary">
      <button class="secondary-button" aria-label="重听本句" @click="play(true)"><RotateCcw :size="16" />重听</button>
      <button class="secondary-button" :aria-pressed="reciting ? reciteRevealed : revealed" @click="toggleOriginal"><Eye :size="16" />{{ (reciting ? reciteRevealed : revealed) ? '隐藏原文' : '显示原文' }}</button>
      <button class="text-button more-actions" aria-label="更多操作" :aria-expanded="menu === 'more'" aria-haspopup="dialog" @click="openMenu('more', $event)"><MoreHorizontal :size="21" /></button>
    </div>
    <button class="primary-button study-primary" :disabled="finished" @click="primary"><Check :size="16" />{{ primaryLabel }}</button>
    <div v-if="checked" class="study-result">
      <span v-if="passed" class="mastered-status">✓ {{ reciting ? '已背会' : '本句正确' }}</span>
      <button v-else-if="reciting" class="text-button" :disabled="!reciteEligible(s.cue)" @click="markRecitation(false)">还不熟，下一句</button>
    </div>
    <Teleport to="body">
      <div v-if="menu" class="action-menu-overlay" @click.self="closeMenu()" @keydown="trap">
        <section ref="dialog" class="action-menu" :style="position" role="dialog" aria-modal="true" aria-label="更多操作">
          <header><h2>更多操作</h2><button class="icon-button" aria-label="关闭操作菜单" @click="closeMenu()"><X :size="18" /></button></header>
            <button @click="run(clearCurrentSentence)">清空本句</button>
            <template v-if="reciting"><button :disabled="!reciteEligible(s.cue)" @click="run(() => markRecitation(false))">还不熟，下一句</button><button :disabled="!reciteEligible(s.cue)" @click="run(() => markRecitation(true))">直接标记已背会</button></template>
            <button class="reset-action" @click="run(reciting ? resetRecitation : resetCurrentDictation)">{{ reciting ? '重置本课背诵' : '重置本课' }}</button>
        </section>
      </div>
    </Teleport>
  </div>
</template>
