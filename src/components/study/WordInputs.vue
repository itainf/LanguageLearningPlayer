<script setup lang="ts">
import { useStudySessionContext } from '../../composables/useStudySession'

const {
  s,
  checked,
  inputEls,
  punctuatedTokens,
  tokens,
  answer,
  resultClass,
  updateWord,
  keydown,
  paste,
} = useStudySessionContext()
</script>

<template>
<div class="word-inputs" :key="s.key()"><label v-for="(word, i) in tokens" :key="i" class="word-field"><span class="word-entry"><span v-if="punctuatedTokens[i]!.prefix" class="word-punctuation">{{ punctuatedTokens[i]!.prefix }}</span><input :ref="el => { if (el) inputEls[i] = el as HTMLInputElement }" :value="answer[i] || ''" :aria-label="`第 ${i + 1} 个单词`" :aria-invalid="checked && resultClass(i) === 'bad'" :class="resultClass(i)" :style="{ width: `${Math.max(3, word.length, (answer[i] || '').length) + 1.2}ch` }" class="word-input" enterkeyhint="next" inputmode="text" type="text" autocomplete="off" autocapitalize="off" :spellcheck="false" maxlength="200" @input="updateWord(i, ($event.target as HTMLInputElement).value)" @keydown="keydown($event, i)" @paste="paste($event, i)"><span v-if="punctuatedTokens[i]!.suffix" class="word-punctuation">{{ punctuatedTokens[i]!.suffix }}</span></span><span>{{ String(i + 1).padStart(2, '0') }}</span></label></div>
</template>
