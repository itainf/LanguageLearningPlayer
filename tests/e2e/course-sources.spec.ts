import { expect, test } from '@playwright/test'

test('course library offers online and custom courses without local materials', async ({ page }) => {
  const localRequests: string[] = []
  page.on('request', request => { if (/\/(media|subtitles)\/book-/.test(request.url())) localRequests.push(request.url()) })
  await page.route('https://nce.ichochy.com/data.json', route => route.fulfill({ json: { books: [{ key: 'NCE1', title: '在线测试课本', path: 'https://example.test/NCE1' }] } }))
  await page.route('https://example.test/NCE1/book.json', route => route.fulfill({ json: { units: [{ title: '测试课程', filename: 'lesson' }] } }))
  await page.route('https://example.test/NCE1/lesson.lrc', route => route.fulfill({ body: '[00:00.00]Hello there. | 你好。' }))
  await page.route('https://example.test/NCE1/lesson.mp3', route => route.abort())
  await page.goto('/')
  await expect(page.getByText('请选择在线教材，或导入自定义课程开始学习。')).toBeVisible()
  await page.getByRole('button', { name: '选择课程', exact: true }).click()
  await expect(page.getByRole('button', { name: '本地教材', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: '自定义', exact: true }).click()
  await expect(page.getByText('暂无自定义课程，可在上方导入。')).toBeVisible()
  await page.getByRole('button', { name: '在线教材', exact: true }).click()
  await page.getByRole('button', { name: /测试课程/ }).click()
  await expect(page.getByRole('heading', { name: '测试课程', exact: true })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('heading', { name: '测试课程', exact: true })).toBeVisible()
  expect(localRequests).toEqual([])
})

