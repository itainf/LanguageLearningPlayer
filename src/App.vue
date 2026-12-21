<script setup lang="ts">
import WordLookup from './components/WordLookup.vue'
import StudyNavigation from './components/study/StudyNavigation.vue'
import StudyHeader from './components/study/StudyHeader.vue'
import AudioPlayer from './components/study/AudioPlayer.vue'
import PracticeArea from './components/study/PracticeArea.vue'
import LessonProgress from './components/study/LessonProgress.vue'
import SubtitlePanel from './components/study/SubtitlePanel.vue'
import StudyDrawer from './components/study/StudyDrawer.vue'
import { useStudySession, provideStudySession } from './composables/useStudySession'
const session = useStudySession()
provideStudySession(session)
const { s, drawer, selectWord, exportBackup, isMobile, keyboardOpen, mobileTab, fileInput, importBackup, message, openDrawer } = session
</script>

<template>
<div class="app-shell" @mouseup="selectWord" :class="{ 'focus-layout': s.layout === 'focus', 'panel-open': drawer, 'mobile-layout': isMobile, 'keyboard-open': keyboardOpen, 'show-subtitles': mobileTab === 'subtitles' }">
    <StudyNavigation />
    <StudyHeader />
    <p v-if="s.storageError" class="alert" role="alert">{{ s.storageError }}</p>
    <div v-if="!s.ready" class="loading">正在读取本地学习记录…</div>
    <div v-else-if="!s.lesson.id" class="loading"><p>请选择在线教材，或导入自定义课程开始学习。</p><button class="primary-button" @click="openDrawer">选择课程</button><p role="status">{{ message }}</p></div>
    <WordLookup v-else>
      <div class="mobile-study-tabs" role="tablist" aria-label="学习区域"><button id="practice-tab" role="tab" :aria-selected="mobileTab === 'practice'" @click="mobileTab = 'practice'">练习</button><button id="subtitles-tab" role="tab" :aria-selected="mobileTab === 'subtitles'" @click="mobileTab = 'subtitles'">字幕 <span>{{ s.lesson.cues.length }}</span></button></div>
      <section class="player-pane" aria-label="音频学习与听写">
        <AudioPlayer />

        <PracticeArea />
        <LessonProgress />
      </section>

      <SubtitlePanel />
    </WordLookup>
    <footer class="app-footer flex flex-wrap justify-between gap-2"><span>专注听见，逐词掌握。</span><span>本地学习 · 无需账号 · <button @click="exportBackup">导出记录备份</button></span></footer>

    <input ref="fileInput" hidden type="file" accept=".json,application/json" @change="importBackup">
    <StudyDrawer />
  </div>
</template>
