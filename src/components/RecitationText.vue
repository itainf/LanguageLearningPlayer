<script setup lang="ts">
import EnglishWords from './EnglishWords.vue'
import { computed } from 'vue'
const props = withDefaults(defineProps<{ text: string; revealed?: boolean; showChinese?: boolean }>(), { showChinese: true })
const parts = computed(() => { const index = Math.max(props.text.lastIndexOf('|'), props.text.lastIndexOf('｜')); return { en: (index < 0 ? props.text : props.text.slice(0,index)).replace(/\/[^/]+\//g,'').trim(), zh: index < 0 ? '' : props.text.slice(index+1).trim() } })
</script>
<template>
  <span class="recitation-text">
    <span v-if="revealed"><EnglishWords :text="parts.en" /></span>
    <span v-if="parts.zh && showChinese" class="subtitle-translation">{{ parts.zh }}</span>
    <span v-else-if="!parts.zh && !revealed" class="subtle">回忆并默写本句，需要时显示原文或重听。</span>
  </span>
</template>
<style scoped>
.recitation-text{display:block;overflow-wrap:anywhere}.recitation-words{line-height:2.1;word-spacing:8px}.subtitle-translation{display:block;margin-top:6px;color:var(--color-muted);font-size:calc(14px * var(--subtitle-scale,1));line-height:1.8}
</style>
