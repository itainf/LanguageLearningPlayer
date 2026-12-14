import { expect, test } from '@playwright/test'
import { readFile } from 'node:fs/promises'

test.use({ permissions: ['microphone'], launchOptions: { args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] } })

test('records a sentence, releases the microphone, restores and compares a playable recording', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => {
    const original = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices)
    ;(window as any).testStreams = []
    navigator.mediaDevices.getUserMedia = async options => { const stream = await original(options); (window as any).testStreams.push(stream); return stream }
  })
  await page.getByRole('button', { name: '跟读', exact: true }).click()
  await expect(page.getByRole('button', { name: '听我的录音', exact: true })).toBeDisabled()
  await page.getByRole('button', { name: '开始录音', exact: true }).click()
  await expect(page.getByRole('button', { name: /停止录音 00:01/ })).toBeVisible()
  expect(await page.locator('audio').evaluate((a: HTMLAudioElement) => a.paused)).toBe(true)
  await page.getByRole('button', { name: /停止录音/ }).click()
  await expect(page.getByText('录音已保存到本机。', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => (window as any).testStreams.every((s: MediaStream) => s.getTracks().every(t => t.readyState === 'ended')))).toBe(true)
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: '下载录音', exact: true }).click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/跟读\.(webm|m4a|ogg)$/)
  const bytes = await readFile((await download.path())!)
  expect(bytes.length).toBeGreaterThan(500)
  const amplitude = await page.evaluate(async raw => {
    const context = new AudioContext()
    try {
      const decoded = await context.decodeAudioData(new Uint8Array(raw).buffer)
      return decoded.getChannelData(0).reduce((peak, value) => Math.max(peak, Math.abs(value)), 0)
    } finally { await context.close() }
  }, [...bytes])
  expect(amplitude).toBeGreaterThan(.001)
  await page.reload()
  await expect(page.getByRole('button', { name: '听我的录音', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: '听我的录音', exact: true }).click()
  await expect(page.getByRole('button', { name: '停止回听', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '停止回听', exact: true }).click()
  await page.getByRole('button', { name: '对比播放', exact: true }).click()
  await expect.poll(() => page.locator('audio').evaluate((a: HTMLAudioElement) => !a.paused)).toBe(true)
  await expect(page.getByRole('button', { name: '停止回听', exact: true })).toBeVisible({ timeout: 5000 })
  await page.getByRole('button', { name: '停止回听', exact: true }).click()
  await page.getByRole('button', { name: '重新录音', exact: true }).click()
  await expect(page.getByRole('button', { name: /停止录音 00:01/ })).toBeVisible()
  await page.getByRole('button', { name: '学习', exact: true }).click()
  await expect(page.getByRole('region', { name: '跟读录音' })).toHaveCount(0)
  await page.getByRole('button', { name: '跟读', exact: true }).click()
  await expect(page.getByRole('button', { name: '听我的录音', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: '重新录音', exact: true }).click()
  await expect(page.getByRole('button', { name: /停止录音 00:01/ })).toBeVisible()
  await page.getByRole('button', { name: '跟读完成，下一句' }).click()
  await expect(page.locator('.current-sentence')).toContainText('Yes?')
  await expect(page.getByRole('button', { name: '听我的录音', exact: true })).toBeDisabled()
  await page.locator('.lesson-footer').getByRole('button', { name: '上一句' }).click()
  await expect(page.getByRole('button', { name: '听我的录音', exact: true })).toBeEnabled()
  await page.setViewportSize({ width: 320, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('shows an actionable microphone permission error', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('denied', 'NotAllowedError') } })
  await page.getByRole('button', { name: '跟读', exact: true }).click()
  await page.getByRole('button', { name: '开始录音', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('麦克风权限未允许')
  await expect(page.getByRole('button', { name: '开始录音', exact: true })).toBeEnabled()
})

test('keeps a downloadable recording when local storage fails', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '跟读', exact: true }).click()
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put
    IDBObjectStore.prototype.put = function (...args: Parameters<IDBObjectStore['put']>) {
      if (this.name === 'recordings') throw new DOMException('full', 'QuotaExceededError')
      return put.apply(this, args)
    }
  })
  await page.getByRole('button', { name: '开始录音', exact: true }).click()
  await expect(page.getByRole('button', { name: /停止录音 00:01/ })).toBeVisible()
  await page.getByRole('button', { name: /停止录音/ }).click()
  await expect(page.getByRole('alert')).toContainText('录音保存失败')
  await expect(page.getByRole('button', { name: '下载录音', exact: true })).toBeEnabled()
  await expect(page.getByRole('button', { name: '听我的录音', exact: true })).toBeEnabled()
})
