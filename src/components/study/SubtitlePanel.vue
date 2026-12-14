<script setup lang="ts">
import { Captions, Download, Upload } from 'lucide-vue-next'
import MobileSubtitleTools from './MobileSubtitleTools.vue'
import RecitationText from '../RecitationText.vue'
import SubtitleText from '../SubtitleText.vue'
import { useStudySessionContext } from '../../composables/useStudySession'

const {
  s,
  hasTextSelection,
  mistakesOnly,
  fileInput,
  transcript,
  reciteRevealed,
  shownCues,
  jump,
  exportBackup,
  formatTime,
} = useStudySessionContext()
</script>

<template>
<section class="subtitle-pane" aria-label="同步字幕"><div class="subtitle-top"><div class="subtitle-heading flex flex-wrap items-center gap-x-4 gap-y-2"><div class="flex items-center gap-2"><Captions :size="19" /><h2>同步字幕</h2><span class="count">{{ shownCues.length }}</span></div><div class="subtitle-options flex flex-wrap items-center gap-x-4 gap-y-2"><label v-if="s.mode === 'recite'"><input v-model="s.recitation.showChinese" type="checkbox">显示中文</label><label class="desktop-subtitle-option" v-if="s.mode === 'dictate'"><input v-model="s.hideUnfinished" type="checkbox">隐藏未完成原文</label><label class="desktop-subtitle-option" v-if="s.mode !== 'recite'"><input v-model="mistakesOnly" type="checkbox">只看错句</label></div><MobileSubtitleTools /><div class="backup-buttons flex gap-1"><button class="icon-button" aria-label="导出学习记录" @click="exportBackup"><Download :size="16" /></button><button class="icon-button" aria-label="导入学习记录" @click="fileInput?.click()"><Upload :size="16" /></button></div></div></div>
        <div ref="transcript" class="subtitle-list"><button v-for="c in shownCues" :key="c.i" class="subtitle-row" :class="{ selected: c.i === s.cue }" :aria-current="c.i === s.cue" :aria-label="`第 ${c.i + 1} 句${s.completed.includes(s.key(c.i)) ? '，已完成' : ''}`" @click="!hasTextSelection() && jump(c.i, s.mode !== 'recite')"><time class="cue-timestamp">{{ formatTime(c.start) }}</time><RecitationText :show-chinese="s.recitation.showChinese" v-if="s.mode === 'recite'" class="cue-copy" :text="c.text" :revealed="s.recitation.mastered.includes(s.key(c.i)) || (c.i === s.cue && reciteRevealed)" /><span v-else-if="s.mode === 'dictate' && s.hideUnfinished && !s.completed.includes(s.key(c.i))" class="hidden-copy"><span class="hidden-line"></span><span>{{ c.i === s.cue ? '正在听写 · 原文已隐藏' : '待听写 · 原文已隐藏' }}</span></span><SubtitleText v-else class="cue-copy" :text="c.text" /></button><p v-if="!shownCues.length" class="empty-state">本课暂无错句。继续练习，错句会自动收集到这里。</p></div>
        <div class="subtitle-foot"><span class="status-dot"></span>{{ s.mode === 'recite' ? '自行核对后标记掌握情况；点击字幕切换句子' : s.mode === 'dictate' && s.hideUnfinished ? '核对正确后显示原文，点击句子可重听' : '点击字幕定位并播放对应句子' }}</div>
      </section>
</template>
