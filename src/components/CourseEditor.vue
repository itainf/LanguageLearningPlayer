<script setup lang="ts">
import { ref } from 'vue'
import type { Lesson } from '../lib/materials'
const props = defineProps<{ lesson: Lesson; error?: string }>()
const emit = defineEmits<{ save: [names: { bookName: string; chapterName: string; title: string }]; cancel: [] }>()
const bookName = ref(props.lesson.bookName || '远程课程'), chapterName = ref(props.lesson.chapterName || '未分章'), title = ref(props.lesson.title)
</script>
<template>
  <section class="remote-import course-editor" aria-label="编辑自定义课程"><h3>编辑自定义课程</h3><form @submit.prevent="emit('save', { bookName, chapterName, title })">
    <label for="edit-book">书名</label><input id="edit-book" v-model="bookName" maxlength="100">
    <label for="edit-chapter">章节名</label><input id="edit-chapter" v-model="chapterName" maxlength="100">
    <label for="edit-title">课程名</label><input id="edit-title" v-model="title" required maxlength="200">
    <p v-if="error" class="error-text" role="alert">{{ error }}</p>
    <div class="flex gap-2"><button class="primary-button" type="submit">保存修改</button><button class="text-button" type="button" @click="emit('cancel')">取消编辑</button></div>
  </form></section>
</template>
