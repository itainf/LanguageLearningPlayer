import { expect, test } from '@playwright/test'
import path from 'node:path'
import { existsSync } from 'node:fs'

test('protects both sides of the four reported Lesson 55 sentence boundaries', async ({ page }) => {
  test.skip(!existsSync('diagnostics/lesson055.lrc') || !existsSync('diagnostics/lesson055.mp3'), '需要本机第 55 课诊断素材')
  test.setTimeout(70000)
  await page.route('https://85.mleo.site/**.lrc', route => route.fulfill({ path: path.resolve('diagnostics/lesson055.lrc'), headers: { 'access-control-allow-origin': '*' }, contentType: 'text/plain' }))
  await page.route('https://85.mleo.site/**.mp3', route => route.fulfill({ path: path.resolve('diagnostics/lesson055.mp3'), headers: { 'access-control-allow-origin': '*' }, contentType: 'audio/mpeg' }))
  await page.goto('/')
  await page.getByRole('button', { name: '打开课程目录', exact: true }).click()
  await page.locator('.remote-import summary').click()
  await page.getByLabel('MP3 文件链接').fill('https://85.mleo.site/NCE1/NCE1(1985%20British%20accent)_055.mp3')
  await page.getByLabel('LRC 文件链接').fill('https://85.mleo.site/NCE1/NCE1(1985%20British%20accent)_055.lrc')
  await page.getByRole('button', { name: '导入并开始学习' }).click()
  await expect(page.getByRole('heading', { name: '55. The Sawyer Family', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '跟读', exact: true }).click()
  await page.evaluate(() => {
    ;(window as any).pauseTimes = []
    ;(window as any).playTimes = []
    document.querySelector('audio')!.addEventListener('playing', event => (window as any).playTimes.push((event.target as HTMLAudioElement).currentTime))
    const original = HTMLMediaElement.prototype.pause
    HTMLMediaElement.prototype.pause = function () { if (!this.paused) (window as any).pauseTimes.push(this.currentTime); original.call(this) }
  })
  for (const [i, start, end] of [[1, .671, 2.915], [2, 3.86, 7.395], [7, 26.19, 29.715], [8, 31.23, 34.9305], [9, 35.311, 38.675], [10, 40.02, 43.61], [11, 44.17, 46.82], [12, 48.0, 50.7555]]) {
    await page.getByRole('button', { name: `第 ${i} 句`, exact: true }).click()
    await expect(page.locator('.pcm-notice')).toContainText('已解码为精确定位音频')
    expect(await page.locator('audio').getAttribute('src')).toMatch(/^blob:/)
    await expect.poll(() => page.locator('audio').evaluate((a: HTMLAudioElement) => !a.paused)).toBe(true)
    const position = await page.evaluate(() => (window as any).playTimes.at(-1))
    expect(position).toBeGreaterThanOrEqual(start! - .002)
    expect(position).toBeLessThan(start! + .25)
    await expect.poll(() => page.locator('audio').evaluate((a: HTMLAudioElement) => a.paused), { timeout: 9000 }).toBe(true)
    const stopped = await page.evaluate(() => (window as any).pauseTimes.at(-1))
    expect(stopped).toBeGreaterThanOrEqual(end! - .02)
    expect(stopped).toBeLessThan(end! + .05)
  }
})
