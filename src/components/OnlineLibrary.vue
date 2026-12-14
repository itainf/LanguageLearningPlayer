<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useOnline } from '../stores/online'
import SourceManager from './SourceManager.vue'
import { getOnlineBooks, getOnlineCourses, onlineBookId, type OnlineBook, type OnlineCourse } from '../lib/online'
const props = defineProps<{ activeBook: number; activeLesson: string; selecting?: boolean }>()
const emit = defineEmits<{ select: [book: number, lesson: string] }>()
const library = useOnline(), chosen = ref(''), page = ref(0), loading = ref(false), error = ref('')
const managing = ref(false)
const catalog = ref<OnlineBook[]>([]), lessons = ref<OnlineCourse[]>([])
const currentBook = computed(() => catalog.value.find(b => b.key === chosen.value))
const visible = computed(() => lessons.value.slice(page.value * 12, page.value * 12 + 12))
let request = 0
function switchSource(event: Event) {
  library.settings = { ...library.settings!, lastUrl: (event.target as HTMLSelectElement).value }
  chosen.value = ''
  void load()
}
function choose(course: OnlineCourse) {
  const book = currentBook.value!
  library.prepare(book, course)
  emit('select', onlineBookId(book.key, book.source), course.id)
}
async function load(force = false, bookOnly = false) {
  const token = ++request
  loading.value = true
  error.value = ''
  lessons.value = []
  page.value = 0
  try {
    if (!bookOnly) {
      catalog.value = []
      await library.initialize()
      const url = library.settings?.lastUrl
      if (!url || token !== request) return
      const books = await getOnlineBooks(url, force)
      if (token !== request) return
      catalog.value = books
      chosen.value = books.find(b => b.key === chosen.value)?.key ??
        books.find(b => onlineBookId(b.key, url) === props.activeBook)?.key ?? books[0]!.key
    }
    const courses = await getOnlineCourses(currentBook.value!, force)
    if (token !== request) return
    lessons.value = courses
    const current = courses.findIndex(c => c.id === props.activeLesson)
    if (current >= 0) page.value = Math.floor(current / 12)
  } catch (e) {
    if (token === request) error.value = (catalog.value.length ? '课程目录' : '书籍目录') + '加载失败：' + (e instanceof Error ? e.message : '网络错误')
  } finally { if (token === request) loading.value = false }
}
function closeManager() {
  managing.value = false
  chosen.value = ''
  void load()
}
onMounted(() => load())
</script>
<template>
  <section class="online-library" aria-label="在线教材">
    <SourceManager v-if="managing" @close="closeManager" />
    <template v-else>
    <div class="flex items-center justify-between gap-2">
      <label for="source-picker">教材源</label>
      <div>
        <button class="text-button" :disabled="loading || selecting" @click="load(true)">刷新目录</button>
        <button class="text-button" :disabled="selecting" @click="managing = true; request++">管理</button>
      </div>
    </div>
    <select v-if="library.settings?.sources.length" id="source-picker" :value="library.settings.lastUrl" :disabled="selecting" @change="switchSource">
      <option v-for="source in library.settings.sources" :key="source.url" :value="source.url">{{ source.name }}</option>
    </select>
    <p v-else-if="!loading && !error" class="library-status">暂无教材源，请点击「管理」添加。</p>
    <template v-if="catalog.length">
      <label class="range-label" for="online-book">选择在线课本</label>
      <select id="online-book" v-model="chosen" :disabled="selecting" @change="load(false, true)">
        <option v-for="book in catalog" :key="book.key" :value="book.key">{{ book.title }}</option>
      </select>
    </template>
    <p v-if="loading" class="library-status" role="status">正在加载目录…</p>
    <div v-else-if="error" class="error-text" role="alert">{{ error }}<button class="text-button" @click="load()">重试</button></div>
    <template v-else-if="lessons.length"><p class="library-status">{{ lessons.length }} 门课程 · 选择课程后加载字幕</p>
      <label class="range-label" for="online-range">课程范围</label><select id="online-range" v-model.number="page"><option v-for="(_, i) in Math.ceil(lessons.length / 12)" :key="i" :value="i">第 {{ i * 12 + 1 }} — {{ Math.min(i * 12 + 12, lessons.length) }} 门</option></select>
      <div class="course-list"><button v-for="lesson in visible" :key="lesson.id" class="course-select" :disabled="selecting" :aria-current="lesson.id === activeLesson" @click="choose(lesson)"><span class="course-number">{{ lesson.label }}</span><span>{{ lesson.title }}</span></button></div>
    </template>
    <p v-if="selecting" class="library-status" role="status">正在加载课程字幕…</p>
    <p class="drawer-note">不同教材源的学习记录独立保存。目录和字幕自动缓存，音频播放需要联网。</p>
    </template>
  </section>
</template>
