<script setup lang="ts">
import { BookOpen, Keyboard, Settings, Bookmark, GraduationCap } from 'lucide-vue-next'
import { useStudySessionContext } from '../../composables/useStudySession'
const { drawer, courseButton, activePanel, togglePanel, closeDrawer, mobileTab } = useStudySessionContext()
</script>

<template>
<nav class="navigation-rail" aria-label="主导航">
      <span class="rail-logo" aria-label="语言学习播放器"><Keyboard :size="25" /></span>
      <button class="rail-button mobile-home" aria-label="返回学习" :class="{ active: !drawer }" @click="closeDrawer(); mobileTab = 'practice'"><GraduationCap :size="22" /><span>学习</span></button>
      <button ref="courseButton" class="rail-button" title="选课" aria-label="打开课程目录" :aria-expanded="drawer && activePanel === 'courses'" :class="{ active: drawer && activePanel === 'courses' }" @click="togglePanel('courses')"><BookOpen :size="22" /><span>选课</span></button>
      <button class="rail-button" title="生词本" aria-label="生词本" :aria-expanded="drawer && activePanel === 'vocabulary'" :class="{ active: drawer && activePanel === 'vocabulary' }" @click="togglePanel('vocabulary')"><Bookmark :size="22" /><span>生词本</span></button>
      <button class="rail-button rail-settings" title="设置" aria-label="设置" :aria-expanded="drawer && activePanel === 'settings'" :class="{ active: drawer && activePanel === 'settings' }" @click="togglePanel('settings')"><Settings :size="22" /><span>设置</span></button>
    </nav>
</template>
