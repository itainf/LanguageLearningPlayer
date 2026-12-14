import { chromium } from '@playwright/test'
import { writeFile, readFile } from 'node:fs/promises'
import path from 'node:path'
const browser = await chromium.launch({ channel: 'msedge', headless: true })
try {
  const page = await browser.newPage()
  await page.route('**/__diag055.mp3', route => route.fulfill({ path: path.resolve('diagnostics/lesson055.mp3'), contentType: 'audio/mpeg' }))
  await page.goto('http://127.0.0.1:5173/')
  const starts = [...(await readFile('diagnostics/lesson055.lrc', 'utf8')).matchAll(/\[(\d+):(\d+\.\d+)\]/g)].map(m => Number(m[1])*60+Number(m[2]))
  const result = await page.evaluate(async starts => {
    const { encodePcmWav, protectSentenceBounds } = await import('/src/lib/pcmAudio.ts')
    const context = new AudioContext({ sampleRate: 48000 })
    try {
      const decoded = await context.decodeAudioData(await (await fetch('/__diag055.mp3')).arrayBuffer())
      const blob = encodePcmWav(decoded)
      const base64 = await new Promise(resolve => { const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]); reader.readAsDataURL(blob) })
      return { base64, ...protectSentenceBounds(decoded, starts) }
    } finally { await context.close() }
  }, starts)
  await writeFile('diagnostics/lesson055-decoded.wav', Buffer.from(result.base64, 'base64'))
  console.log(JSON.stringify(starts.map((original,i)=>({original,corrected:result.starts[i],end:result.ends[i]})),null,2))
} finally { await browser.close() }
