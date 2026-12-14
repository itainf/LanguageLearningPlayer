<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { SlidersHorizontal, X } from 'lucide-vue-next'
import { useStudySessionContext } from '../../composables/useStudySession'
const { s, reciteReview, setReciteReview, isMobile, reciteCompleted, bodyCount } = useStudySessionContext()
const summary = computed(() => `${reciteReview.value ? '只练不熟' : '整课练习'} · 已背会 ${reciteCompleted.value}/${bodyCount.value}`)
const opened = ref(false), trigger = ref<HTMLButtonElement>(), panel = ref<HTMLElement>()
const review = ref(false)
let previousOverflow = ''
async function open() {
  review.value = reciteReview.value
  previousOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden'
  opened.value = true
  await nextTick(); panel.value?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
}
function close() {
  if (!opened.value) return
  opened.value = false; document.body.style.overflow = previousOverflow
  nextTick(() => trigger.value?.focus({ preventScroll: true }))
}
function apply() {
  const changedRange = reciteReview.value !== review.value
  reciteReview.value = review.value
  close()
  if (changedRange) setReciteReview()
  s.save()
}
function trap(e: KeyboardEvent) {
  if (e.key === 'Escape') { e.preventDefault(); close(); return }
  if (e.key !== 'Tab') return
  const buttons = Array.from(panel.value?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') || [])
  if (e.shiftKey && document.activeElement === buttons[0]) { e.preventDefault(); buttons.at(-1)?.focus() }
  else if (!e.shiftKey && document.activeElement === buttons.at(-1)) { e.preventDefault(); buttons[0]?.focus() }
}
watch(isMobile, value => { if (!value) close() })
onUnmounted(() => { if (opened.value) document.body.style.overflow = previousOverflow })
</script>
<template>
  <div class="recitation-toolbar desktop-recitation-settings flex flex-wrap justify-center gap-2">
    <label>练习范围 <select v-model="reciteReview" aria-label="背诵范围" @change="setReciteReview"><option :value="false">背诵整课</option><option :value="true">只练不熟的句子</option></select></label>
    <span class="recitation-mastery subtle">已背会 {{ reciteCompleted }} / {{ bodyCount }} 句</span>
  </div>
  <button ref="trigger" class="recitation-settings-summary" aria-label="调整背诵设置" aria-haspopup="dialog" :aria-expanded="opened" @click="open"><span>{{ summary }}</span><span class="summary-adjust"><SlidersHorizontal :size="16" />调整</span></button>
  <Teleport to="body">
    <div v-if="opened" class="recitation-settings-overlay" @click.self="close" @keydown="trap">
      <section ref="panel" class="recitation-settings-sheet" role="dialog" aria-modal="true" aria-label="练习设置">
        <header><h2>练习设置</h2><button class="icon-button" aria-label="关闭练习设置" @click="close"><X :size="20" /></button></header>
        <fieldset><legend>练习范围</legend><div class="settings-choices"><button :aria-pressed="!review" @click="review = false">整课练习</button><button :aria-pressed="review" @click="review = true">只练不熟</button></div></fieldset>
        <button class="primary-button settings-apply" @click="apply">完成</button>
      </section>
    </div>
  </Teleport>
</template>
