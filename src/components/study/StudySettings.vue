<script setup lang="ts">
import { Download, Upload } from 'lucide-vue-next'
import { useStudySessionContext } from '../../composables/useStudySession'
const { s, fileInput, exportBackup } = useStudySessionContext()
</script>

<template>
<section class="settings-panel"><h3>阅读与外观</h3>        <label for="theme-picker">界面样式</label><select id="theme-picker" v-model="s.theme"><option value="dark">深色</option><option value="light">Light</option></select>
        <label for="font-size-picker">字号</label><select id="font-size-picker" v-model="s.fontSize"><option value="small">小</option><option value="medium">中</option><option value="large">大</option></select><h3>字幕查词</h3>
        <label class="flex items-center gap-2"><input v-model="s.wordLookup" type="checkbox">悬停查词</label>
        <label class="flex items-center gap-2"><input v-model="s.pauseOnLookup" :disabled="!s.wordLookup" type="checkbox">查词时自动暂停</label>
        <p class="subtle">鼠标停在英文单词上，或用手指长按查词。开启自动暂停后，关闭卡片会继续播放。</p>
        <h3>学习记录</h3><button class="secondary-button" @click="exportBackup"><Download :size="16" />导出学习记录</button><button class="secondary-button" @click="fileInput?.click()"><Upload :size="16" />导入学习记录</button><p class="subtle">学习记录保存在当前浏览器，请定期导出备份。生词本在其面板中单独备份。</p></section>
</template>
