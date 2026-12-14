import { computed, onUnmounted, ref, watch, type Ref } from 'vue'
import Dexie, { type Table } from 'dexie'

interface Recording {
  id: string; blob: Blob; seconds: number; mime: string; createdAt: number; title: string; peak?: number; device?: string
}
const db = new Dexie('concept-learner-recordings') as Dexie & { recordings: Table<Recording, string> }
db.version(1).stores({ recordings: 'id, createdAt' })

export function useRecording(key: Ref<string>, active: Ref<boolean>, title: () => string, stopOriginal: () => void) {
  const saved = ref<Recording | null>(null), recording = ref(false), pending = ref(false), listening = ref(false)
  const seconds = ref(0), notice = ref(''), error = ref(''), saving = ref(false)
  const devices = ref<MediaDeviceInfo[]>([]), selectedDevice = ref('default'), inputLabel = ref(''), level = ref(0), signalWarning = ref('')
  const unsaved = new Map<string, Recording>()
  let request = 0, loadRequest = 0, playbackRequest = 0, session: { recorder: MediaRecorder; stream: MediaStream; done: Promise<void> } | null = null
  let clock: ReturnType<typeof setInterval> | undefined, replay: HTMLAudioElement | null = null, replayUrl = ''
  const supported = computed(() => typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia)

  async function refreshDevices() {
    try { devices.value = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'audioinput') }
    catch { error.value = '无法读取麦克风设备列表，请使用本机地址或 HTTPS。' }
  }
  function stopPlayback() {
    ++playbackRequest
    if (replay) { replay.pause(); replay.removeAttribute('src'); replay.load(); replay = null }
    if (replayUrl) URL.revokeObjectURL(replayUrl)
    replayUrl = ''; listening.value = false
  }
  async function load() {
    const version = ++loadRequest, id = key.value
    saved.value = null
    try {
      const value = unsaved.get(id) || await db.recordings.get(id) || null
      if (version === loadRequest && key.value === id) saved.value = value
    } catch { if (version === loadRequest) { saved.value = unsaved.get(id) || null; error.value = '录音记录读取失败，可继续录制并下载保存。' } }
  }
  async function stopCapture() {
    ++request; pending.value = false
    const current = session
    if (!current) return
    if (current.recorder.state !== 'inactive') current.recorder.stop()
    current.stream.getTracks().forEach(t => t.stop())
    await current.done
  }
  async function start() {
    if (recording.value || pending.value || saving.value) return
    stopOriginal(); stopPlayback(); error.value = ''; notice.value = ''; signalWarning.value = ''; level.value = 0
    if (!supported.value) { error.value = '当前浏览器不能录音，请使用本机地址，在 Edge 或 Chrome 中打开。'; return }
    const id = key.value, name = title(), version = ++request
    pending.value = true
    let stream: MediaStream | undefined, context: AudioContext | undefined
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, ...(selectedDevice.value !== 'default' ? { deviceId: { exact: selectedDevice.value } } : {}) }, video: false })
      if (version !== request || key.value !== id || !active.value) { stream.getTracks().forEach(t => t.stop()); return }
      inputLabel.value = stream.getAudioTracks()[0]?.label || '默认麦克风'
      void refreshDevices()
      let analyser: AnalyserNode | undefined, samples: Float32Array<ArrayBuffer> | undefined, peak = 0
      try {
        context = new AudioContext()
        await context.resume()
        if (version !== request || key.value !== id || !active.value) { stream.getTracks().forEach(t => t.stop()); void context.close(); return }
        analyser = context.createAnalyser(); analyser.fftSize = 1024
        context.createMediaStreamSource(stream).connect(analyser)
        samples = new Float32Array(analyser.fftSize)
      } catch { if (context) void context.close(); context = undefined; analyser = undefined }
      const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t))
      const recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined)
      const chunks: Blob[] = [], started = performance.now()
      let resolveDone!: () => void
      const done = new Promise<void>(resolve => { resolveDone = resolve })
      let failed = false
      recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data) }
      recorder.onerror = () => { failed = true; if (key.value === id) error.value = '录音中断，之前保存的录音仍保留。'; if (recorder.state !== 'inactive') recorder.stop(); stream!.getTracks().forEach(t => t.stop()) }
      recorder.onstop = async () => {
        clearInterval(clock); clock = undefined
        stream!.getTracks().forEach(t => t.stop())
        recording.value = false; saving.value = true; level.value = 0
        const measured = context?.state === 'running'
        if (context) void context.close()
        if (key.value === id && measured && peak < .003) signalWarning.value = '麦克风输入接近静音，请检查设备选择、物理静音开关和系统输入音量后重录。'
        const elapsed = (performance.now() - started) / 1000
        try {
          const blob = new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type || 'audio/webm' })
          if (failed || blob.size === 0) { if (key.value === id) error.value ||= '没有录到有效音频，请检查麦克风后重试。'; return }
          const value: Recording = { id, title: name, blob, seconds: elapsed, mime: blob.type, createdAt: Date.now(), peak: measured ? peak : undefined, device: inputLabel.value }
          unsaved.set(id, value)
          if (key.value === id) { ++loadRequest; saved.value = value; seconds.value = elapsed }
          try { await db.recordings.put(value); unsaved.delete(id); if (key.value === id) notice.value = '录音已保存到本机。' }
          catch { if (key.value === id) error.value = '录音保存失败，请立即下载；当前录音仍可回听。' }
        } finally { saving.value = false; if (session?.recorder === recorder) session = null; resolveDone() }
      }
      recorder.start(250); session = { recorder, stream, done }; recording.value = true; seconds.value = 0
      clock = setInterval(() => {
        if (analyser && samples && context?.state === 'running') {
          analyser.getFloatTimeDomainData(samples)
          const rms = Math.sqrt(samples.reduce((sum, value) => sum + value * value, 0) / samples.length)
          peak = Math.max(peak, rms); level.value = rms < .0001 ? 0 : Math.min(100, Math.max(0, (20 * Math.log10(rms) + 60) / 60 * 100))
          if (seconds.value >= 3 && peak < .003) signalWarning.value = '暂未检测到明显声音，请对着麦克风说话并检查音量条。'
          else if (peak >= .003) signalWarning.value = ''
        }
        seconds.value = (performance.now() - started) / 1000; if (seconds.value >= 180) { notice.value = '单次录音已达到 3 分钟，自动停止。'; void stopCapture() } }, 200)
    } catch (e) {
      if (context) void context.close()
      stream?.getTracks().forEach(t => t.stop())
      if (version === request) error.value = e instanceof DOMException && e.name === 'NotAllowedError' ? '麦克风权限未允许，请在浏览器地址栏的网站权限中开启。' : '无法打开麦克风，请检查设备是否连接或被其他程序占用。'
    } finally { if (version === request) pending.value = false }
  }
  async function playSaved() {
    const id = key.value
    await stopCapture()
    if (key.value !== id || !active.value) return
    const value = saved.value
    if (!value) return
    stopOriginal(); stopPlayback(); error.value = ''
    replayUrl = URL.createObjectURL(value.blob); replay = new Audio(replayUrl); replay.volume = 1; replay.muted = false
    replay.onended = stopPlayback
    replay.onerror = () => { error.value = '录音回放失败，可下载后重试。'; stopPlayback() }
    const version = playbackRequest
    try { await replay.play(); if (version === playbackRequest) listening.value = true } catch { if (version === playbackRequest) { error.value = '回放被浏览器阻止，请再次点击回听。'; stopPlayback() } }
  }
  function download() {
    const value = saved.value
    if (!value) return
    const url = URL.createObjectURL(value.blob), a = document.createElement('a')
    const extension = value.mime.includes('mp4') ? 'm4a' : value.mime.includes('ogg') ? 'ogg' : 'webm'
    a.href = url; a.download = `${value.title.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').slice(0, 100)}-跟读.${extension}`; a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  watch([key, active], () => { stopPlayback(); void stopCapture(); notice.value = ''; error.value = ''; signalWarning.value = ''; void load(); if (active.value && navigator.mediaDevices) void refreshDevices() }, { immediate: true, flush: 'sync' })
  onUnmounted(() => { ++loadRequest; stopPlayback(); void stopCapture(); clearInterval(clock) })
  return { devices, selectedDevice, inputLabel, level, signalWarning, refreshDevices, saved, recording, pending, listening, seconds, notice, error, saving, supported, start, stopCapture, stopPlayback, playSaved, download }
}
