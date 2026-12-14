import type { Cue } from './materials'

// Prefer a detected end inside the quiet gap, independently of the next start.
export function sentenceEnd(cues: Cue[], index: number, duration: number): number {
  const start = cues[index]?.start ?? 0
  const detected = cues[index]?.end
  const next = cues.slice(index + 1).find(c => c.start > start)?.start
  if (detected !== undefined && Number.isFinite(detected) && detected > start) return Math.min(detected, next ?? (duration || detected), duration || detected)
  if (next === undefined) return duration
  const end = duration > 0 ? Math.min(next, duration) : next
  return Math.max(start, end)
}

export async function seekForPlayback(audio: HTMLAudioElement, time: number): Promise<void> {
  if (audio.readyState === 0) await mediaEvent(audio, 'loadedmetadata')
  audio.currentTime = Math.min(time, Number.isFinite(audio.duration) ? audio.duration : time)
  if (audio.seeking) await mediaEvent(audio, 'seeked')
}

function mediaEvent(audio: HTMLAudioElement, event: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const cleanup = () => { clearTimeout(timer); audio.removeEventListener(event, done); audio.removeEventListener('error', fail) }
    const done = () => { cleanup(); resolve() }
    const fail = () => { cleanup(); reject(new Error('音频加载或定位失败')) }
    const timer = setTimeout(fail, 10000)
    audio.addEventListener(event, done, { once: true }); audio.addEventListener('error', fail, { once: true })
  })
}
