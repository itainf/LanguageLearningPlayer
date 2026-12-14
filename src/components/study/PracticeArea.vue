<script setup lang="ts">
import { RotateCcw } from 'lucide-vue-next'
import PracticeActions from './PracticeActions.vue'
import SubtitleText from '../SubtitleText.vue'
import WordInputs from './WordInputs.vue'
import RecitationPractice from './RecitationPractice.vue'
import RecordingPanel from './RecordingPanel.vue'
import { useStudySessionContext } from '../../composables/useStudySession'

const {
  s, message, revealed, current, play, step, canNext,
} = useStudySessionContext()
</script>

<template>
<div class="practice-area">
          <template v-if="s.mode === 'dictate'"><WordInputs :key="s.key()" /></template>
          <RecitationPractice v-else-if="s.mode === 'recite'" />
          <p v-else class="current-sentence"><SubtitleText :text="current.text" /></p>
          <PracticeActions v-if="s.mode === 'dictate' || s.mode === 'recite'" />
          <div v-else class="practice-actions flex flex-wrap items-center justify-center gap-2"><button class="secondary-button" @click="play(true)"><RotateCcw :size="15" />重听本句</button><button v-if="s.mode === 'shadow'" class="primary-button" :disabled="!canNext" @click="step(1, true)">跟读完成，下一句<kbd>↵</kbd></button></div>
          <RecordingPanel />
          <p v-if="s.mode === 'shadow'" class="shadow-guide">听一句，跟读一句 · 空格播放 / 暂停 · Enter 下一句</p><p v-if="revealed && s.mode === 'dictate'" class="revealed"><SubtitleText :text="current.text" /></p><p class="feedback" aria-live="polite">{{ message }}</p>
          <div v-if="s.mode === 'dictate' || s.mode === 'recite'" class="keyboard-hints flex flex-wrap justify-center gap-3"><span><kbd>Space</kbd> 下一词</span><span><kbd>⌫</kbd> 空格返回上一词</span><span><kbd>Enter</kbd> 核对 / 继续</span><span><kbd>Ctrl ←</kbd> 重听</span></div>
        </div>
</template>
