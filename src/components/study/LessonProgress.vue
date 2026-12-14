<script setup lang="ts">
import { computed } from 'vue'
import { Volume2 } from 'lucide-vue-next'
import { useStudySessionContext } from '../../composables/useStudySession'
const { s, checked, tokens, answer, correct, lessonCompleted, bodyCount, reciteCompleted, step, canPrev, canNext } = useStudySessionContext()
const bodyPosition = computed(() => s.lesson.cues.slice(0,s.cue + 1).filter(c => c.body).length)
const position = computed(() => s.mode === 'learn' ? `第 ${s.cue + 1} / ${s.lesson.cues.length} 句` : `正文第 ${bodyPosition.value} / ${bodyCount.value} 句`)
const progress = computed(() => {
  if (s.mode === 'recite') return { value: reciteCompleted.value, total: bodyCount.value, label: `${reciteCompleted.value} / ${bodyCount.value} 句已背会` }
  if (s.mode === 'dictate') return { value: lessonCompleted.value, total: bodyCount.value, label: `${lessonCompleted.value} / ${bodyCount.value} 句听写完成` }
  if (s.mode === 'shadow') return { value: bodyPosition.value, total: bodyCount.value, label: '跟读位置' }
  return { value: s.cue + 1, total: s.lesson.cues.length, label: '学习位置' }
})
</script>
<template>
  <div class="lesson-footer">
    <div class="flex items-center justify-between gap-2">
      <button class="text-button" :disabled="!canPrev" @click="step(-1)">← 上一句</button>
      <span class="subtle sentence-position">{{ position }}</span>
      <button class="text-button" :disabled="!canNext" @click="step(1)">下一句 →</button>
    </div>
    <div class="completion-track" role="progressbar" :aria-label="progress.label" aria-valuemin="0" :aria-valuemax="progress.total" :aria-valuenow="progress.value"><span :style="{ width: `${progress.total ? progress.value / progress.total * 100 : 0}%` }"></span></div>
    <div class="summary flex flex-wrap justify-between gap-3">
      <span><Volume2 :size="13" /> {{ (s.bookId < 0 || s.bookId >= 5) ? '远程音频' : '原版音频' }}</span>
      <span v-if="s.mode === 'dictate'">输入 {{ answer.filter(w => w.trim()).length }} 词 · 正确率 {{ checked ? Math.round(correct / tokens.length * 100) + '%' : '—' }}</span>
      <span>进度保存在本机</span>
    </div>
  </div>
</template>
