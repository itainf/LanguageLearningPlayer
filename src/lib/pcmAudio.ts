// Decode the complete compressed file once. PCM WAV has direct sample offsets,
// avoiding the MP3 seek index and preserving native playback-rate pitch handling.
export interface PreparedPcm { url: string; starts: number[]; ends: number[] }
export async function preparePcmAudio(url: string, starts: number[] = []): Promise<PreparedPcm> {
  const response = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(30000) })
  if (!response.ok) throw new Error(`音频下载失败：${response.status}`)
  const bytes = await response.arrayBuffer()
  if (bytes.byteLength > 50 * 1024 * 1024) throw new Error('音频过大，暂时使用原文件播放')
  const context = new AudioContext()
  try {
    const audio = await context.decodeAudioData(bytes)
    if (audio.length * audio.numberOfChannels * 2 > 100 * 1024 * 1024) throw new Error('解码音频过大，暂时使用原文件播放')
    return { url: URL.createObjectURL(encodePcmWav(audio)), ...protectSentenceBounds(audio, starts) }
  } finally { await context.close() }
}

// Conservative silence-based protection, not speech recognition: only move a
// marker back when a substantial quiet gap ended within the previous 600 ms.
export function protectSentenceBounds(audio: Pick<AudioBuffer, 'sampleRate' | 'length' | 'getChannelData' | 'numberOfChannels'>, starts: number[]): { starts: number[]; ends: number[] } {
  const step = Math.max(1, Math.round(audio.sampleRate * .01))
  const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i))
  const quiet: { start: number; end: number }[] = []
  let beginning = -1
  for (let i = 0; i < audio.length; i += step) {
    const length = Math.min(step, audio.length - i)
    let loudest = 0
    for (const channel of channels) {
      let energy = 0
      for (let j = i; j < i + length; j++) energy += channel[j]! ** 2
      loudest = Math.max(loudest, Math.sqrt(energy / length))
    }
    if (loudest < .008) { if (beginning < 0) beginning = i / audio.sampleRate }
    else if (beginning >= 0) { quiet.push({ start: beginning, end: i / audio.sampleRate }); beginning = -1 }
  }
  if (beginning >= 0) quiet.push({ start: beginning, end: audio.length / audio.sampleRate })
  const result: number[] = []
  for (const [index, marker] of starts.entries()) {
    let corrected = marker
    if (!quiet.some(gap => gap.start <= marker && marker < gap.end)) {
      const gap = quiet.filter(g => g.end <= marker && marker - g.end <= .6 && g.end - g.start >= .2).at(-1)
      if (gap) corrected = Math.max(gap.start, gap.end - .02)
    }
    const previous = result[index - 1]
    result.push(previous !== undefined && marker > starts[index - 1]! ? Math.max(previous + .001, corrected) : corrected)
  }
  const ends = result.map((start, i) => {
    const boundary = result[i + 1] ?? audio.length / audio.sampleRate
    const gap = quiet.find(g => g.start > start && g.start < boundary && g.end >= boundary - .001 && g.end - g.start >= .2)
    // End well inside the inter-sentence pause, independently of where the next
    // sentence starts. This also gives the media output pipeline room to drain.
    return gap && boundary - gap.start >= .12 ? gap.start + (boundary - gap.start) / 2 : boundary
  })
  return { starts: result, ends }
}
export function protectSentenceStarts(audio: Pick<AudioBuffer, 'sampleRate' | 'length' | 'getChannelData' | 'numberOfChannels'>, starts: number[]): number[] {
  return protectSentenceBounds(audio, starts).starts
}

export function encodePcmWav(audio: Pick<AudioBuffer, 'numberOfChannels' | 'sampleRate' | 'length' | 'getChannelData'>): Blob {
  const channels = audio.numberOfChannels, size = audio.length * channels * 2
  const buffer = new ArrayBuffer(44 + size), view = new DataView(buffer)
  const text = (offset: number, value: string) => [...value].forEach((char, i) => view.setUint8(offset + i, char.charCodeAt(0)))
  text(0, 'RIFF'); view.setUint32(4, 36 + size, true); text(8, 'WAVE'); text(12, 'fmt ')
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, channels, true)
  view.setUint32(24, audio.sampleRate, true); view.setUint32(28, audio.sampleRate * channels * 2, true)
  view.setUint16(32, channels * 2, true); view.setUint16(34, 16, true); text(36, 'data'); view.setUint32(40, size, true)
  const data = Array.from({ length: channels }, (_, i) => audio.getChannelData(i))
  for (let i = 0, offset = 44; i < audio.length; i++) for (let c = 0; c < channels; c++, offset += 2) {
    const sample = Math.max(-1, Math.min(1, data[c]![i]!))
    view.setInt16(offset, Math.round(sample * (sample < 0 ? 32768 : 32767)), true)
  }
  return new Blob([buffer], { type: 'audio/wav' })
}
