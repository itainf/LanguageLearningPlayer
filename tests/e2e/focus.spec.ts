import { expect, test } from '@playwright/test'

test('focus subtitles track the playing sentence within their own scroll container', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 })
  await page.goto('/')
  await page.getByLabel('页面布局', { exact: true }).selectOption('focus')
  await page.getByRole('button', { name: '播放', exact: true }).click()
  await expect.poll(() => page.locator('audio').evaluate((a: HTMLAudioElement) => !a.paused)).toBe(true)
  await page.locator('audio').evaluate((audio: HTMLAudioElement) => { audio.currentTime = 23.3 })
  await expect(page.locator('.subtitle-row[aria-current=true]')).toHaveAttribute('aria-label', '第 9 句')
  const alignment = () => page.locator('.subtitle-list').evaluate(list => {
    const row = list.querySelector<HTMLElement>('[aria-current="true"]')!
    const bounds = list.getBoundingClientRect(), current = row.getBoundingClientRect()
    const desired = Math.max(0, Math.min(list.scrollTop + current.top - bounds.top - list.clientTop - Math.max(0, (list.clientHeight - current.height) / 2), list.scrollHeight - list.clientHeight))
    return { visible: current.top >= bounds.top - 1 && current.bottom <= bounds.bottom + 1, centered: Math.abs(list.scrollTop - desired) <= 1, scrolled: list.scrollTop > 0 }
  })
  await expect.poll(alignment).toEqual({ visible: true, centered: true, scrolled: true })
  await page.getByRole('button', { name: '暂停', exact: true }).click()
  await page.setViewportSize({ width: 1440, height: 1000 })
  await expect.poll(alignment).toEqual({ visible: true, centered: true, scrolled: true })
  await page.getByLabel('页面布局', { exact: true }).selectOption('default')
  await page.getByLabel('页面布局', { exact: true }).selectOption('focus')
  await expect.poll(alignment).toEqual({ visible: true, centered: true, scrolled: true })
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('focus layout moves the player above right subtitles and preserves playback and drafts', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/')
  await page.getByRole('button', { name: '播放', exact: true }).click()
  await expect.poll(() => page.locator('audio').evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThan(.2)
  const before = await page.locator('audio').evaluate((a: HTMLAudioElement) => a.currentTime)
  await page.getByLabel('页面布局', { exact: true }).selectOption('focus')
  await expect.poll(() => page.locator('audio').evaluate((a: HTMLAudioElement, time: number) => !a.paused && a.currentTime >= time, before)).toBe(true)
  const practice = (await page.locator('.practice-area').boundingBox())!
  const player = (await page.locator('.audio-card').boundingBox())!
  const subtitles = (await page.locator('.subtitle-pane').boundingBox())!
  expect(player.x).toBeGreaterThanOrEqual(practice.x + practice.width - 1)
  expect(subtitles.y).toBeGreaterThanOrEqual(player.y + player.height)
  expect(subtitles.x).toBeCloseTo(player.x, 0)
  expect(subtitles.width).toBeCloseTo(player.width, 0)
  await page.getByRole('button', { name: '听写', exact: true }).click()
  const first = page.getByRole('textbox', { name: '第 1 个单词', exact: true })
  await first.fill('Excuse')
  await page.getByLabel('页面布局', { exact: true }).selectOption('default')
  await expect(first).toHaveValue('Excuse')
  await page.getByLabel('页面布局', { exact: true }).selectOption('focus')
  await page.reload()
  await expect(page.getByLabel('页面布局', { exact: true })).toHaveValue('focus')
  await expect(first).toHaveValue('Excuse')
  await page.screenshot({ path: 'test-results/focus-desktop.png', fullPage: true })
  for (const width of [320, 390, 820, 1024, 1920]) {
    await page.setViewportSize({ width, height: 1000 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const audioBounds = (await page.locator('.audio-card').boundingBox())!
    if (width <= 760) await page.getByRole('tab', { name: /字幕/ }).click()
    const subtitleBounds = (await page.locator('.subtitle-pane').boundingBox())!
    expect(subtitleBounds.x).toBeCloseTo(audioBounds.x, 0)
    expect(subtitleBounds.width).toBeCloseTo(audioBounds.width, 0)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.screenshot({ path: 'test-results/focus-mobile.png', fullPage: true })
})
