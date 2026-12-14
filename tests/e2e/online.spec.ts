import { expect, test } from '@playwright/test'
import path from 'node:path'
import { readFile } from 'node:fs/promises'

const books = [
  { key: 'NCE1', title: 'NCE1 English Book', path: 'https://nce.mleo.site/NCE1' },
  { key: 'NCE1(85)', title: 'NCE1 English Book(85)', path: 'https://85.mleo.site/NCE1' },
]
test.beforeEach(async ({ page }) => {
  // Emulate LAN HTTP: IndexedDB and random bytes exist, secure-context crypto methods do not.
  await page.addInitScript(() => {
    Object.defineProperty(window.crypto, 'subtle', { configurable: true, value: undefined })
    Object.defineProperty(window.crypto, 'randomUUID', { configurable: true, value: undefined })
  })
})

test('online books use exact filenames, share the player and restore cached progress', async ({ page, browser }) => {
  const requests: string[] = []
  await page.route('https://nce.ichochy.com/data.json', route => route.fulfill({ json: { books }, headers: { 'access-control-allow-origin': '*' } }))
  await page.route('https://nce.mleo.site/**', route => {
    requests.push(decodeURIComponent(route.request().url()))
    const url = route.request().url()
    if (url.endsWith('book.json')) return route.fulfill({ json: { units: [{ title: '053&054.An Interesting Climate', filename: '053&054.An Interesting Climate' }] }, headers: { 'access-control-allow-origin': '*' } })
    if (url.endsWith('.lrc')) return route.fulfill({ body: '[ti:An Interesting Climate]\n[00:01.00]Hello there. | 你好。\n[00:03.00]How are you? | 你好吗？', headers: { 'access-control-allow-origin': '*' } })
    return route.fulfill({ path: path.resolve('public/demo-english/daily/001.mp3'), contentType: 'audio/mpeg', headers: { 'access-control-allow-origin': '*' } })
  })
  await page.route('https://85.mleo.site/**', route => {
    requests.push(decodeURIComponent(route.request().url()))
    const url = route.request().url()
    if (url.endsWith('book.json')) return route.fulfill({ json: { units: [{ title: '001. Excuse Me', filename: 'NCE1(1985 British accent)_001' }] }, headers: { 'access-control-allow-origin': '*' } })
    if (url.endsWith('.lrc')) return route.fulfill({ body: '[00:01.00]Hello there.', headers: { 'access-control-allow-origin': '*' } })
    return route.fulfill({ path: path.resolve('public/demo-english/daily/001.mp3'), contentType: 'audio/mpeg', headers: { 'access-control-allow-origin': '*' } })
  })
  await page.goto('/')
  await page.getByRole('button', { name: '打开课程目录', exact: true }).click()
  await page.getByRole('button', { name: '在线教材', exact: true }).click()
  await expect(page.getByLabel('选择在线课本')).toHaveValue('NCE1')
  await page.getByRole('button', { name: '053&054 053&054.An Interesting Climate', exact: true }).click()
  await expect(page.getByRole('heading', { name: '053&054.An Interesting Climate', exact: true })).toBeVisible()
  expect(requests.some(url => url.endsWith('053&054.An Interesting Climate.lrc'))).toBe(true)
  await page.getByRole('button', { name: '听写', exact: true }).click()
  const first = page.getByRole('textbox', { name: '第 1 个单词', exact: true })
  await first.fill('Hello')
  await page.getByRole('textbox', { name: '第 2 个单词', exact: true }).fill('there')
  await page.getByRole('button', { name: '核对答案' }).click()
  await expect(page.locator('.feedback')).toContainText('全部正确')
  await page.getByRole('button', { name: '重听本句', exact: true }).click()
  await expect(page.locator('.pcm-notice')).toContainText('已解码为精确定位音频')
  await expect.poll(() => page.locator('audio').evaluate((a: HTMLAudioElement) => !a.paused)).toBe(true)
  await page.reload()
  await expect(first).toHaveValue('Hello')
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: '导出学习记录', exact: true }).click()
  const download = await downloadPromise
  const context = await browser.newContext()
  try {
    await context.route('https://**/*', route => route.abort())
    const restored = await context.newPage()
    await restored.goto('/')
    await expect(restored.getByRole('button', { name: '选择课程', exact: true })).toBeVisible()
    const legacy = JSON.parse(await readFile((await download.path())!, 'utf8'))
    expect(legacy.sourceSettings.sources[0].url).toBe('https://nce.ichochy.com/data.json')
    delete legacy.sourceSettings
    delete legacy.onlineSelection.book.source
    await restored.locator('input[type=file]').setInputFiles({ name: 'legacy.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(legacy)) })
    await expect(restored.getByRole('heading', { name: '053&054.An Interesting Climate', exact: true })).toBeVisible()
    await expect(restored.getByRole('textbox', { name: '第 1 个单词', exact: true })).toHaveValue('Hello')
  } finally { await context.close() }
  await page.getByRole('button', { name: '打开课程目录', exact: true }).click()
  await page.getByLabel('选择在线课本').selectOption('NCE1(85)')
  await page.getByRole('button', { name: '001 001. Excuse Me', exact: true }).click()
  await expect(page.getByRole('heading', { name: '001. Excuse Me', exact: true })).toBeVisible()
  await expect(first).toHaveValue('')
  expect(requests.some(url => url.endsWith('NCE1(1985 British accent)_001.lrc'))).toBe(true)
  await page.context().setOffline(true)
  await page.getByRole('button', { name: '打开课程目录', exact: true }).click()
  await page.getByLabel('选择在线课本').selectOption('NCE1')
  await page.getByRole('button', { name: '053&054 053&054.An Interesting Climate', exact: true }).click()
  await expect(first).toHaveValue('Hello')
  await page.context().setOffline(false)
})

test('failed online index leaves the course picker available and allows retry', async ({ page }) => {
  let failed = true
  await page.route('https://nce.ichochy.com/data.json', route => failed ? route.fulfill({ status: 503, headers: { 'access-control-allow-origin': '*' } }) : route.fulfill({ json: { books }, headers: { 'access-control-allow-origin': '*' } }))
  await page.route('https://nce.mleo.site/NCE1/book.json', route => route.fulfill({ json: { units: [{ title: '课程', filename: 'lesson' }] }, headers: { 'access-control-allow-origin': '*' } }))
  await page.goto('/')
  await page.getByRole('button', { name: '打开课程目录', exact: true }).click()
  await page.getByRole('button', { name: '在线教材', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('书籍目录加载失败')
  failed = false
  await page.getByRole('button', { name: '重试', exact: true }).click()
  await expect(page.getByRole('button', { name: '1 课程', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '关闭课程目录', exact: true }).click()
  await expect(page.getByRole('button', { name: '选择课程', exact: true })).toBeVisible()
})
