<script setup lang="ts">
import EnglishWords from './EnglishWords.vue'
import { computed } from 'vue'

const props = defineProps<{ text: string }>()
const lines = computed(() => {
  const separator = Math.max(props.text.lastIndexOf('|'), props.text.lastIndexOf('｜'))
  if (separator < 0) return { original: props.text, translation: '' }
  return { original: props.text.slice(0, separator).trim(), translation: props.text.slice(separator + 1).trim() }
})
</script>

<template>
  <span><EnglishWords :text="lines.original" /><span v-if="lines.translation" class="subtitle-translation">{{ lines.translation }}</span></span>
</template>

<style scoped>
.subtitle-translation { display: block; margin-top: 6px; color: var(--color-muted); font:14px/1.8 var(--font-sans); letter-spacing: normal; }
</style>
