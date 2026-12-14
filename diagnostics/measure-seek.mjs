import { chromium } from '@playwright/test'
import path from 'node:path'
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const page = await browser.newPage()
  await page.route('**/__diag055.mp3', route => route.fulfill({ path: path.resolve('diagnostics/lesson055.mp3'), contentType: 'audio/mpeg' }))
  await page.goto('http://127.0.0.1:5173/')
  const result = await page.evaluate(async usePcm => {
    const ctx = new AudioContext({ sampleRate: 48000 }); await ctx.resume()
    const decoded = await ctx.decodeAudioData(await (await fetch('/__diag055.mp3')).arrayBuffer())
    const reference = decoded.getChannelData(0), sr = ctx.sampleRate
    let sourceUrl = '/__diag055.mp3'
    if (usePcm) { const { encodePcmWav } = await import('/src/lib/pcmAudio.ts'); sourceUrl = URL.createObjectURL(encodePcmWav(decoded)) }
    const a = new Audio(sourceUrl); a.preload = 'auto'
    await new Promise(resolve => a.onloadedmetadata = resolve)
    const source = ctx.createMediaElementSource(a), processor = ctx.createScriptProcessor(2048, 1, 1), mute = ctx.createGain(); mute.gain.value = 0
    source.connect(processor); processor.connect(mute); mute.connect(ctx.destination)
    const output = []
    for (const target of [.671, 3.961, 8.311]) {
      a.pause(); a.currentTime = target
      if (a.seeking) await new Promise(resolve => a.onseeked = resolve)
      const chunks = []
      processor.onaudioprocess = event => { chunks.push(new Float32Array(event.inputBuffer.getChannelData(0))) }
      await a.play(); await new Promise(resolve => setTimeout(resolve, 1200)); a.pause(); processor.onaudioprocess = null
      const pcm = new Float32Array(chunks.reduce((n, x) => n + x.length, 0)); let position = 0
      for (const chunk of chunks) { pcm.set(chunk, position); position += chunk.length }
      let onset = pcm.findIndex(v => Math.abs(v) > .01)
      const size = Math.min(Math.floor(sr * .3), pcm.length - onset), stride = 24
      let best = -Infinity, bestIndex = 0
      for (let index = Math.max(0, Math.floor((target - .6) * sr)); index < Math.min(reference.length - size, (target + 1.2) * sr); index += 12) {
        let dot = 0, norm = 0, norm2 = 0
        for (let j = 0; j < size; j += stride) { const x = pcm[onset + j], y = reference[index + j]; dot += x*y; norm += x*x; norm2 += y*y }
        const correlation = dot / Math.sqrt(norm * norm2 || 1)
        if (correlation > best) { best = correlation; bestIndex = index }
      }
      const refOnset = reference.findIndex((v, i) => i >= target * sr && Math.abs(v) > .01)
      output.push({ target, capturedOnset: onset / sr, matchingReference: bestIndex / sr, expectedFirstSound: refOnset / sr, correlation: best, offset: bestIndex / sr - refOnset / sr })
    }
    a.pause(); await ctx.close()
    return { decodedDuration: decoded.duration, mediaDuration: a.duration, output }
  }, process.argv[2] === 'wav')
  console.log(JSON.stringify(result, null, 2))
} finally { await browser.close() }
