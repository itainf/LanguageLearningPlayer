<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Headphones, Play, Pause, SkipBack, SkipForward, Repeat2 } from 'lucide-vue-next'
import { useStudySessionContext } from '../../composables/useStudySession'

const {
  s, isMobile, mobileTab,
  audio,
  playing,
  duration,
  audioError,
  playbackSource,
  preparingAudio,
  precisionNotice,
  pause,
  persistSoon,
  play,
  onEnded,
  onPlay,
  onPause,
  step,
  canPrev,
  canNext,
  loaded,
  seek,
  formatTime,
} = useStudySessionContext()
const expanded = ref(false)
const miniPlayer = computed(() => isMobile.value && !expanded.value)
watch([mobileTab, () => s.lesson.id], () => { expanded.value = false })
</script>

<template>
<div class="audio-card" :class="{ 'mini-player': miniPlayer, 'mobile-player-expandable': isMobile }">
          <div class="audio-meta flex items-center justify-between"><span>NEW CONCEPT ENGLISH</span><span class="local-badge"><span></span> {{ (s.bookId < 0 || s.bookId >= 5) ? '远程音频' : '本地音频' }}</span></div>
          <div class="disc"><Headphones :size="38" :stroke-width="1.5" /></div>
          <div class="eyebrow">{{ s.book.name }}<template v-if="s.lesson.chapterName"> / {{ s.lesson.chapterName }}</template> / LESSON {{ s.lesson.label }}</div><h1>{{ s.lesson.title }}</h1><button v-if="isMobile" class="player-expand-button" :aria-expanded="expanded" @click="expanded = !expanded">{{ expanded ? '收起播放器' : '展开播放器' }}</button>
          <div class="wave" :class="{ playing }" aria-hidden="true"><span v-for="i in 53" :key="i" :style="{ height: `${8 + Math.abs(Math.sin(i * 1.7)) * 24 + Math.sin(i * .3) ** 2 * 18}px`, animationDelay: `${i * .04}s` }"></span></div>
          <input aria-label="音频进度" class="timeline" type="range" min="0" :max="duration || 1" step="0.01" :value="s.time" :disabled="!duration" @input="seek">
          <div class="time-row flex justify-between"><span>{{ formatTime(s.time) }}</span><span class="mini-time-separator">/</span><span>{{ formatTime(duration) }}</span></div>
          <div class="audio-controls flex flex-wrap items-center justify-center gap-3"><button class="icon-button" :disabled="!canPrev" aria-label="上一句" @click="step(-1)"><SkipBack :size="18" /></button><button class="play-button" :aria-label="playing ? '暂停' : '播放'" @click="playing ? pause() : play()"><Pause v-if="playing" :size="22" fill="currentColor" /><Play v-else :size="22" fill="currentColor" /></button><button class="icon-button" :disabled="!canNext" aria-label="下一句" @click="step(1)"><SkipForward :size="18" /></button><label class="loop-control"><input v-model="s.loop" :disabled="s.mode === 'shadow'" type="checkbox"><Repeat2 :size="15" /> 单句循环</label></div>
          <p v-if="preparingAudio || precisionNotice" class="pcm-notice" :class="{ 'is-preparing': preparingAudio }" role="status">{{ preparingAudio ? '正在准备精确音频，首次需要下载并解码…' : precisionNotice }}</p><p v-if="audioError" role="alert" class="error-text">{{ audioError }} <button @click="audio?.load()">重新加载</button></p>
          <audio ref="audio" :src="playbackSource" preload="metadata" @loadedmetadata="loaded" @play="onPlay" @pause="onPause" @ended="onEnded" @error="audioError = (s.bookId < 0 || s.bookId >= 5) ? '远程音频加载失败，请检查链接是否过期、需要登录或禁止外部播放。' : '音频加载失败，请执行 npm run prepare:materials 后重试。'" @timeupdate="persistSoon" />
        </div>
</template>
