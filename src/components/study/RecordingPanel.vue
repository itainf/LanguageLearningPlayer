<script setup lang="ts">
import { Download } from 'lucide-vue-next'
import { useStudySessionContext } from '../../composables/useStudySession'
const { s, voice, compareRecording, formatTime } = useStudySessionContext()
</script>

<template>
<section v-if="s.mode === 'shadow'" class="recording-panel" aria-label="跟读录音">
            <div class="microphone-settings flex flex-wrap items-center justify-center gap-2"><label for="microphone-device">麦克风</label><select id="microphone-device" v-model="voice.selectedDevice" :disabled="voice.recording || voice.pending || voice.saving"><option value="default">系统默认麦克风</option><option v-for="device in voice.devices.filter(d => d.deviceId && d.deviceId !== 'default')" :key="device.deviceId" :value="device.deviceId">{{ device.label || '麦克风设备' }}</option></select><button class="text-button" :disabled="voice.recording" @click="voice.refreshDevices()">刷新设备</button></div>
            <div v-if="voice.recording" class="microphone-level"><span>输入音量</span><div class="level-track" role="meter" aria-label="麦克风输入音量" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(voice.level)"><span :style="{ width: `${voice.level}%` }"></span></div><span>{{ Math.round(voice.level) }}%</span></div>
            <p v-if="voice.recording && voice.inputLabel" class="recording-status">当前设备：{{ voice.inputLabel }}</p><p v-if="voice.signalWarning" class="error-text" role="status">{{ voice.signalWarning }}</p>
            <div class="recording-actions flex flex-wrap items-center justify-center gap-2">
              <button v-if="voice.recording" class="record-button recording" @click="voice.stopCapture()"><span class="record-dot"></span>停止录音 {{ formatTime(voice.seconds) }}</button>
              <button v-else class="record-button" :disabled="voice.pending || voice.saving" @click="voice.start()"><span class="record-dot"></span>{{ voice.pending ? '等待麦克风权限…' : voice.saving ? '正在保存…' : voice.saved ? '重新录音' : '开始录音' }}</button>
              <button class="secondary-button" :disabled="!voice.saved || voice.recording || voice.pending || voice.saving" @click="voice.listening ? voice.stopPlayback() : voice.playSaved()">{{ voice.listening ? '停止回听' : '听我的录音' }}</button>
              <button class="secondary-button" :disabled="!voice.saved || voice.recording || voice.pending || voice.saving" @click="compareRecording">对比播放</button>
              <button class="text-button" :disabled="!voice.saved || voice.recording || voice.pending || voice.saving" @click="voice.download()"><Download :size="14" />下载录音</button>
            </div>
            <p class="recording-status" aria-live="polite">{{ voice.recording ? '正在录制麦克风，点击停止完成。' : voice.saved ? `本句录音 ${formatTime(voice.saved.seconds)} · 录音仅保存在本机` : '手动开始录音 · 每句保留最近一次录音' }}</p>
            <p v-if="voice.notice" class="recording-status" aria-live="polite">{{ voice.notice }}</p><p v-if="voice.error" class="error-text" role="alert">{{ voice.error }}</p>
          </section>
</template>
