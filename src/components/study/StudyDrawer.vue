<script setup lang="ts">
import { X } from 'lucide-vue-next'
import VocabularyPanel from '../VocabularyPanel.vue'
import StudySettings from './StudySettings.vue'
import CourseLibrary from './CourseLibrary.vue'
import { useStudySessionContext } from '../../composables/useStudySession'

const {
  s,
  drawer,
  drawerClose,
  selectedWord,
  selectedSentence,
  activePanel,
  current,
  closeDrawer,
  trapDrawer,
} = useStudySessionContext()
</script>

<template>
<div v-if="drawer" class="drawer-overlay" @click.self="closeDrawer"><aside class="course-drawer" role="dialog" :aria-modal="false" :aria-label="activePanel === 'courses' ? '课程与章节' : activePanel === 'vocabulary' ? '生词本' : '设置'" @keydown="trapDrawer"><div class="flex items-center justify-between"><div><span class="eyebrow">LEARNING SPACE</span><h2>{{ activePanel === 'courses' ? '课程与章节' : activePanel === 'vocabulary' ? '生词本' : '设置' }}</h2></div><button ref="drawerClose" class="icon-button" :aria-label="activePanel === 'courses' ? '关闭课程目录' : '关闭功能面板'" @click="closeDrawer"><X :size="20" /></button></div><VocabularyPanel v-if="activePanel === 'vocabulary'" :source="[s.book.name, s.lesson.title].join(' · ')" :sentence="selectedWord ? selectedSentence : current?.text || ''" :selected-word="selectedWord" /><StudySettings v-else-if="activePanel === 'settings'" /><CourseLibrary v-else /></aside></div>
</template>
