<script setup lang="ts">
import { computed } from 'vue'
import { savedWords } from '../lib/vocabulary'
import { cleanLookupWord } from '../lib/dictionary'
import { useStudy } from '../stores/study'

const props = defineProps<{ text: string }>()
const s = useStudy()
const pieces = computed(() => {
  const result: { text: string; word?: string }[] = []
  let offset = 0
  for (const match of props.text.matchAll(/[/／][^/／\n]+[/／]|[a-z]+(?:['’‘-][a-z]+)*/gi)) {
    if (!/^[a-z]/i.test(match[0])) continue
    if (match.index > offset) result.push({ text: props.text.slice(offset, match.index) })
    result.push({ text: match[0], word: cleanLookupWord(match[0]) })
    offset = match.index + match[0].length
  }
  if (offset < props.text.length) result.push({ text: props.text.slice(offset) })
  return result
})
</script>
<template>
  <template v-if="s.wordLookup"><template v-for="(piece,i) in pieces" :key="i"><span v-if="piece.word" :data-word="piece.word" :class="{ 'saved-word': savedWords.has(piece.word) }">{{ piece.text }}</span><template v-else>{{ piece.text }}</template></template></template>
  <template v-else>{{ text }}</template>
</template>
<style scoped>
[data-word]{border-radius:3px; -webkit-touch-callout:none}
.saved-word{text-decoration:underline dotted var(--color-accent);text-underline-offset:.24em}
[data-word].looking-up{background:color-mix(in srgb,var(--color-accent) 21%,transparent);color:var(--color-accent)}
@media (pointer: coarse){[data-word]{-webkit-user-select:none;user-select:none}}
</style>
