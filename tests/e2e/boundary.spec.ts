import { expect, test } from '@playwright/test'

test('built-in Excuse Me title stops before the following Listen introduction', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Excuse Me!' })).toBeVisible()
  await page.evaluate(() => {
    ;(window as any).lastSentenceStop = null
    const pause = HTMLMediaElement.prototype.pause
    HTMLMediaElement.prototype.pause = function () { if (!this.paused && this === document.querySelector('audio')) (window as any).lastSentenceStop = this.currentTime; pause.call(this) }
  })
  await page.getByRole('button', { name: '第 2 句', exact: true }).click()
  await expect(page.locator('.pcm-notice')).toContainText('已依据相邻停顿保护')
  await expect.poll(() => page.locator('audio').evaluate((a: HTMLAudioElement) => !a.paused)).toBe(true)
  await expect.poll(() => page.locator('audio').evaluate((a: HTMLAudioElement) => a.paused)).toBe(true)
  const end = await page.evaluate(() => (window as any).lastSentenceStop)
  expect(end).toBeGreaterThan(4.63)
  expect(end).toBeLessThan(4.70)
  await expect(page.locator('.subtitle-row[aria-current=true]')).toHaveAttribute('aria-label', '第 2 句')
})

test('clicking a subtitle in learn mode seeks once and stops after that sentence', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Excuse Me!' })).toBeVisible()
  await page.locator('audio').evaluate(a => {
    ;(window as any).seekCount = 0
    a.addEventListener('seeking', () => (window as any).seekCount++)
  })
  await page.getByRole('button', { name: '第 5 句', exact: true }).click()
  await expect.poll(() => page.locator('audio').evaluate((a: HTMLAudioElement) => !a.paused)).toBe(true)
  expect(await page.evaluate(() => (window as any).seekCount)).toBe(1)
  await expect.poll(() => page.locator('audio').evaluate((a: HTMLAudioElement) => a.paused)).toBe(true)
  await expect(page.locator('.feedback')).toContainText('本句播放完毕')
  await expect(page.locator('.pcm-notice')).toContainText('已解码为精确定位音频')
  expect(await page.locator('audio').getAttribute('src')).toMatch(/^blob:/)
  await expect(page.locator('.subtitle-row[aria-current=true]')).toHaveAttribute('aria-label', '第 5 句')
})

test('sentence playback seeks before starting and pauses before the next cue at different speeds', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '听写', exact: true }).click()
  await page.evaluate(() => {
    const original = HTMLMediaElement.prototype.pause
    ;(window as any).pauseTimes = []
    ;(window as any).playTimes = []
    HTMLMediaElement.prototype.pause = function () {
      if (!this.paused && this === document.querySelector('audio')) (window as any).pauseTimes.push(this.currentTime)
      original.call(this)
    }
    document.querySelector('audio')!.addEventListener('playing', e => (window as any).playTimes.push((e.target as HTMLAudioElement).currentTime))
  })
  for (const rate of [1, 1.5, 2]) {
    await page.getByLabel('播放倍速').selectOption(String(rate))
    await page.getByRole('button', { name: '播放', exact: true }).click()
    await expect.poll(() => page.locator('audio').evaluate((a: HTMLAudioElement) => !a.paused)).toBe(true)
    await expect.poll(() => page.locator('audio').evaluate((a: HTMLAudioElement) => a.paused)).toBe(true)
    const end = await page.evaluate(() => (window as any).pauseTimes.at(-1))
    expect(end).toBeGreaterThan(16.29)
    expect(end).toBeLessThan(16.36)
    const start = await page.evaluate(() => (window as any).playTimes.at(-1))
    expect(start).toBeGreaterThanOrEqual(15.10)
    expect(start).toBeLessThan(15.24)
  }
  await page.reload()
  await expect(page.locator('#sentence-trim')).toHaveCount(0)
})
