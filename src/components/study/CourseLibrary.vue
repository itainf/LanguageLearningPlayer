<script setup lang="ts">
import { Check, Pencil } from 'lucide-vue-next'
import RemoteImport from '../RemoteImport.vue'
import CourseEditor from '../CourseEditor.vue'
import OnlineLibrary from '../OnlineLibrary.vue'
import { useStudySessionContext } from '../../composables/useStudySession'

const {
  s,
  editingLesson,
  editError,
  librarySource,
  selectingOnline,
  onlineError,
  drawerBooks,
  pickerChapter,
  pickerBook,
  page,
  selectedBook,
  chapterNames,
  chapterLessons,
  visibleLessons,
  setLibrarySource,
  chooseOnline,
  saveCourseNames,
  choose,
  importRemote,
} = useStudySessionContext()
</script>

<template>
<div class="library-sources" role="group" aria-label="教材来源"><button :aria-pressed="librarySource === 'online'" @click="setLibrarySource('online')">在线教材</button><button :aria-pressed="librarySource === 'custom'" @click="setLibrarySource('custom')">自定义</button></div><OnlineLibrary v-if="librarySource === 'online'" :active-book="s.bookId" :active-lesson="s.lesson.id" :selecting="selectingOnline" @select="chooseOnline" /><p v-if="onlineError" class="error-text" role="alert">{{ onlineError }}</p><template v-if="librarySource !== 'online'"><RemoteImport :book-names="s.books.filter(b => b.id >= 5).map(b => b.name)" @imported="importRemote" /><CourseEditor v-if="editingLesson" :key="editingLesson.id" :lesson="editingLesson" :error="editError" @save="saveCourseNames" @cancel="editingLesson = null" /><template v-if="drawerBooks.length"><div class="book-tabs grid grid-cols-4 gap-2"><button v-for="book in drawerBooks" :key="book.id" :aria-pressed="pickerBook === book.id" @click="pickerBook = book.id; page = 0">{{ book.name }}</button></div><p class="subtle">{{ selectedBook.subtitle }} · {{ selectedBook.lessons.length }} 组音频</p><template v-if="pickerBook >= 5"><label class="range-label" for="remote-chapter-picker">选择章节</label><select id="remote-chapter-picker" v-model="pickerChapter" @change="page = 0"><option value="">全部章节</option><option v-for="name in chapterNames" :key="name" :value="name">{{ name }}</option></select></template><label class="range-label" for="chapter-range">{{ pickerBook >= 5 ? '课程范围' : '章节范围' }}</label><select id="chapter-range" v-model.number="page"><option v-for="(_, i) in Math.ceil(chapterLessons.length / 12)" :key="i" :value="i">{{ pickerBook >= 5 ? `第 ${i * 12 + 1} — ${Math.min(i * 12 + 12, chapterLessons.length)} 课` : `第 ${selectedBook.lessons[i * 12]!.label} — ${selectedBook.lessons[Math.min(i * 12 + 11, selectedBook.lessons.length - 1)]!.label} 课` }}</option></select><div class="course-list"><div v-for="(lesson, index) in visibleLessons" :key="lesson.id" class="course-item"><button class="course-select" :aria-current="lesson.id === s.lesson.id" @click="choose(lesson.id)"><span class="course-number">{{ pickerBook >= 5 ? page * 12 + index + 1 : lesson.label }}</span><span>{{ lesson.title }}</span><Check v-if="lesson.id === s.lesson.id" :size="15" /></button><button v-if="pickerBook >= 5" class="edit-course-button" :aria-label="`编辑课程：${lesson.title}`" @click="editingLesson = lesson; editError = ''"><Pencil :size="14" /></button></div></div></template><p v-else class="drawer-note">暂无自定义课程，可在上方导入。</p></template>
</template>
