<script setup lang="ts">
import { ref } from 'vue'
import { useOnline } from '../stores/online'
import { getOnlineBooks, getOnlineCourses } from '../lib/online'
import { normalizeSource, sourceSettings, type Source } from '../lib/sources'

const emit = defineEmits<{ close: [] }>()
const library = useOnline()
const draft = ref<Source>()
const original = ref('')
const busy = ref(false), error = ref(''), notice = ref('')
function edit(item?: Source) {
  original.value = item?.url ?? ''
  draft.value = item ? { ...item } : { name: '', url: '' }
  error.value = notice.value = ''
}
function remove(item: Source) {
  if (!confirm('删除教材源“' + item.name + '”？已保存的学习记录会保留。')) return
  const config = library.settings!
  library.settings = sourceSettings({ ...config, sources: config.sources.filter(s => s.url !== item.url) })
  notice.value = error.value = ''
}
function setDefault(url: string) {
  library.settings = { ...library.settings!, defaultUrl: url, lastUrl: url }
  notice.value = '已设为默认并切换到该教材源。'
  error.value = ''
}
async function verify(item: Source, save = false) {
  error.value = notice.value = ''
  busy.value = true
  try {
    const source = normalizeSource(item)
    const config = library.settings ?? sourceSettings({ sources: [] })
    if (save && config.sources.some(s => s.url === source.url && s.url !== original.value))
      throw new Error('教材源地址已存在。')
    if (!save || source.url !== original.value) {
      const books = await getOnlineBooks(source.url, true)
      const courses = await getOnlineCourses(books[0]!, true)
      notice.value = source.name + ' · 共 ' + books.length + ' 本，首本 ' + courses.length + ' 课'
    }
    if (!save) return
    const sources = original.value ? config.sources.map(s => s.url === original.value ? source : s) : [...config.sources, source]
    const defaultUrl = config.defaultUrl === original.value ? source.url : config.defaultUrl
    library.settings = sourceSettings({ sources, defaultUrl, lastUrl: source.url })
    emit('close')
  } catch (e) {
    error.value = e instanceof TypeError ? '无法访问，请检查网络和服务器跨域设置。' : e instanceof Error ? e.message : '检测失败'
  } finally { busy.value = false }
}
</script>
<template>
  <div class="flex items-center justify-between">
    <strong>教材源管理</strong><button class="text-button" :disabled="busy" @click="emit('close')">返回选课</button>
  </div>
  <p v-if="busy" role="status" class="library-status">正在检测书籍和首本课程目录…</p>
  <p v-if="error" role="alert" class="error-text">{{ error }}</p>
  <p v-if="notice" role="status" class="library-status">{{ notice }}</p>
  <form v-if="draft" class="source-form" @submit.prevent="verify(draft, true)" @input="notice = error = ''">
    <label>教材源名称<input v-model="draft.name" maxlength="80" required :disabled="busy" placeholder="日常英语"></label>
    <label>教材源地址<input v-model.trim="draft.url" type="url" required :disabled="busy" placeholder="https://example.com/data.json"></label>
    <p class="library-status">保存新地址时会检测书籍目录和第一本书的课程目录。</p>
    <div class="source-actions">
      <button class="primary-button" :disabled="busy">保存</button>
      <button type="button" :disabled="busy" @click="verify(draft)">检测</button>
      <button type="button" :disabled="busy" @click="draft = undefined; error = notice = ''">取消</button>
    </div>
  </form>
  <template v-else>
    <button class="secondary-button add-source" :disabled="busy" @click="edit()">＋ 添加教材源</button>
    <article v-for="item in library.settings?.sources" :key="item.url">
      <strong>{{ item.name }}</strong>
      <span v-if="item.url === library.settings?.defaultUrl" class="default-tag">默认</span>
      <p class="library-status">{{ item.url }}</p>
      <div class="source-actions">
        <button :disabled="busy" @click="verify(item)">检测</button>
        <button :disabled="busy" @click="edit(item)">编辑</button>
        <button v-if="item.url !== library.settings?.defaultUrl" :disabled="busy" @click="setDefault(item.url)">设为默认</button>
        <button class="remove" :disabled="busy" @click="remove(item)">删除</button>
      </div>
    </article>
  </template>
</template>
<style scoped>
article,.source-form { border-top:1px solid var(--line); margin-top:14px; padding-top:14px; overflow-wrap:anywhere; font-size:14px }
article p { margin-top:4px }
.default-tag { margin-left:8px; color:var(--color-accent); font-size:12px }
.add-source { margin-top:14px; width:100% }
.source-actions { display:flex; flex-wrap:wrap; gap:6px; margin-top:10px }
.source-actions button { font-size:13px; padding:6px 9px; border-radius:6px; min-height:36px }
.source-actions button:not(.primary-button),input { background:var(--color-page); border:1px solid var(--line) }
.remove { color:var(--bad) }
input { display:block; width:100%; margin:6px 0 14px; padding:9px; border-radius:7px; font-size:16px }
</style>
