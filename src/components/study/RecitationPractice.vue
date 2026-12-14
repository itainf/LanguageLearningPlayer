<script setup lang="ts">
import RecitationSettings from './RecitationSettings.vue'
import RecitationText from '../RecitationText.vue'
import WordInputs from './WordInputs.vue'
import { useStudySessionContext } from '../../composables/useStudySession'

const {
  s, current, reciteRevealed,
} = useStudySessionContext()
</script>

<template>
<section class="recitation-panel" aria-label="背诵练习">
            <RecitationSettings />
            <WordInputs :key="s.key()" />
            <p class="current-sentence"><RecitationText :show-chinese="s.recitation.showChinese" :text="current.text" :revealed="reciteRevealed" /></p>
          </section>
</template>
