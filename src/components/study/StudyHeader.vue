<script setup lang="ts">
import { Keyboard, PanelsTopLeft } from 'lucide-vue-next'
import { useStudySessionContext } from '../../composables/useStudySession'
const { s, setMode } = useStudySessionContext()
</script>

<template>
<header class="app-header flex flex-wrap items-center justify-between gap-5">
      <a class="brand flex items-center gap-3" href="/" aria-label="语言学习播放器 首页"><span class="brand-icon"><Keyboard :size="25" /></span><div>语言学习播放器<span class="brand-sub">每一句都算进步</span></div></a>
      <div class="header-toolbar">
        <div class="header-controls flex flex-wrap items-center gap-2">
        <label class="mobile-mode-picker">模式<select aria-label="手机学习模式" :value="s.mode" :disabled="!s.ready" @change="setMode(($event.target as HTMLSelectElement).value as typeof s.mode)"><option value="learn">学习</option><option value="dictate">听写</option><option value="shadow">跟读</option><option value="recite">背诵</option></select></label>
        <div class="mode-switch desktop-learning-modes flex" aria-label="学习模式"><button :disabled="!s.ready" :aria-pressed="s.mode === 'learn'" @click="setMode('learn')">学习</button><button :disabled="!s.ready" :aria-pressed="s.mode === 'dictate'" @click="setMode('dictate')">听写</button><button :disabled="!s.ready" :aria-pressed="s.mode === 'shadow'" @click="setMode('shadow')">跟读</button><button :disabled="!s.ready" :aria-pressed="s.mode === 'recite'" @click="setMode('recite')">背诵</button></div>
        <label class="sr-only" for="rate">播放倍速</label><select id="rate" v-model.number="s.rate"><option v-for="r in [.5, .75, 1, 1.25, 1.5, 2]" :key="r" :value="r">{{ r }}×</option></select>
        <label class="layout-picker layout-switch"><PanelsTopLeft :size="15" /><select v-model="s.layout" aria-label="页面布局"><option value="default">默认布局</option><option value="focus">专注布局</option></select></label>

        </div>
      </div>
    </header>
</template>
