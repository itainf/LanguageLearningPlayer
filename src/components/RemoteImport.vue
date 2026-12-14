<script setup lang="ts">
import { ref } from 'vue'
import { loadRemoteLesson } from '../lib/remote'
import type { Lesson } from '../lib/materials'
const emit = defineEmits<{ imported: [lesson: Lesson] }>()
defineProps<{ bookNames?: string[] }>()
const bookName = ref(''), chapterName = ref('')
const title = ref(''), audio = ref(''), lrc = ref(''), loading = ref(false), error = ref('')
async function submit() {
  if (loading.value) return
  loading.value = true; error.value = ''
  try { emit('imported', await loadRemoteLesson(audio.value, lrc.value, title.value, bookName.value, chapterName.value)); audio.value = ''; lrc.value = ''; title.value = '' }
  catch (e) { error.value = e instanceof Error ? e.message : '导入失败，请重试。' }
  finally { loading.value = false }
}
</script>
<template>
  <details class="remote-import"><summary>＋ 导入远程音频与字幕</summary><form @submit.prevent="submit">
    <label for="remote-book">书名（可选）</label><input id="remote-book" v-model="bookName" list="remote-book-names" maxlength="100" placeholder="例如：新概念英语第一册" :disabled="loading"><datalist id="remote-book-names"><option v-for="name in bookNames" :key="name" :value="name" /></datalist>
    <label for="remote-chapter">章节名（可选）</label><input id="remote-chapter" v-model="chapterName" maxlength="100" placeholder="例如：第一章 日常生活" :disabled="loading">
    <label for="remote-title">课程名（可选）</label><input id="remote-title" v-model="title" maxlength="200" placeholder="默认使用 LRC 标题" :disabled="loading">
    <label for="remote-audio">MP3 文件链接</label><input id="remote-audio" v-model="audio" type="url" required placeholder="https://example.com/lesson.mp3" :disabled="loading">
    <label for="remote-lrc">LRC 文件链接</label><input id="remote-lrc" v-model="lrc" type="url" required placeholder="https://example.com/lesson.lrc" :disabled="loading">
    <p>使用可直接访问的文件链接。字幕服务器须允许跨域访问；网页分享链接不能直接导入。课程会保存在本机，音频播放仍需联网。</p>
    <p v-if="error" class="error-text" role="alert">{{ error }}</p>
    <button class="primary-button" type="submit" :disabled="loading">{{ loading ? '正在读取字幕…' : '导入并开始学习' }}</button>
  </form></details>
</template>
