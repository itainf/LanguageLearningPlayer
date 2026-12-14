<script setup lang="ts">
import { nextTick, onUnmounted, ref, watch } from 'vue'
import { MoreHorizontal, X, Download, Upload } from 'lucide-vue-next'
import { useStudySessionContext } from '../../composables/useStudySession'
const { s, mistakesOnly, exportBackup, fileInput, isMobile } = useStudySessionContext()
const opened = ref(false), trigger = ref<HTMLButtonElement>(), panel = ref<HTMLElement>()
let overflow = ''
async function open() { overflow = document.body.style.overflow; document.body.style.overflow = 'hidden'; opened.value = true; await nextTick(); panel.value?.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true }) }
function close() { if (!opened.value) return; opened.value = false; document.body.style.overflow = overflow; nextTick(() => trigger.value?.focus({ preventScroll: true })) }
function trap(e: KeyboardEvent) {
  if (e.key === 'Escape') { e.preventDefault(); close(); return }
  if (e.key !== 'Tab') return
  const items = Array.from(panel.value?.querySelectorAll<HTMLElement>('button,input') || [])
  if (e.shiftKey && document.activeElement === items[0]) { e.preventDefault(); items.at(-1)?.focus() }
  else if (!e.shiftKey && document.activeElement === items.at(-1)) { e.preventDefault(); items[0]?.focus() }
}
watch([isMobile, () => s.mode], () => { close() })
onUnmounted(() => { if (opened.value) document.body.style.overflow = overflow })
</script>
<template>
  <button ref="trigger" class="icon-button mobile-subtitle-tools" aria-label="字幕更多操作" :aria-expanded="opened" aria-haspopup="dialog" @click="open"><MoreHorizontal :size="19" /></button>
  <Teleport to="body"><div v-if="opened" class="action-menu-overlay" @click.self="close" @keydown="trap"><section ref="panel" class="action-menu subtitle-tools-sheet" role="dialog" aria-modal="true" aria-label="字幕选项"><header><h2>字幕选项</h2><button class="icon-button" aria-label="关闭字幕选项" @click="close"><X :size="18" /></button></header><label v-if="s.mode === 'dictate'"><input v-model="s.hideUnfinished" type="checkbox">隐藏未完成原文</label><label v-if="s.mode !== 'recite'"><input v-model="mistakesOnly" type="checkbox">只看错句</label><button @click="close(); exportBackup()"><Download :size="16" />导出学习记录</button><button @click="close(); fileInput?.click()"><Upload :size="16" />导入学习记录</button></section></div></Teleport>
</template>
