import { expect, test } from '@playwright/test'

test('fills the window and reflows without horizontal overflow after resizing', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Excuse Me!' })).toBeVisible()
  const sizes = [320, 390, 768, 820, 1024, 1440, 1920, 2560]
  const measurements = []
  for (const width of sizes) {
    await page.setViewportSize({ width, height: 960 })
    const result = await page.evaluate(() => {
      const shell = document.querySelector('.app-shell')!.getBoundingClientRect()
      const player = document.querySelector('.player-pane')!.getBoundingClientRect()
      const subtitles = document.querySelector('.subtitle-pane')!.getBoundingClientRect()
      return { viewport: innerWidth, shell: shell.width, overflow: document.documentElement.scrollWidth > innerWidth, stacked: subtitles.top >= player.bottom - 1 }
    })
    measurements.push(result)
  }
  console.log('Responsive measurements:', JSON.stringify(measurements))
  for (const result of measurements) {
    expect(result.overflow, `horizontal overflow at ${result.viewport}px`).toBe(false)
    expect(result.shell, `page should fill ${result.viewport}px`).toBeCloseTo(result.viewport, 0)
    expect(result.stacked, `column layout at ${result.viewport}px`).toBe(result.viewport <= 900)
  }
  await page.setViewportSize({ width: 1920, height: 1080 })
  await page.screenshot({ path: 'test-results/responsive-wide.png', fullPage: true })
  await page.setViewportSize({ width: 820, height: 960 })
  await page.screenshot({ path: 'test-results/responsive-narrow.png', fullPage: true })
})
test('desktop header remains at the viewport top while the study content scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 650 })
  await page.goto('/')
  await page.getByRole('button', { name: '背诵', exact: true }).click()
  const header = page.locator('.app-header')
  const original = (await header.boundingBox())!
  await page.evaluate(() => window.scrollTo(0,300))
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0)
  const scrolled = (await header.boundingBox())!
  expect(scrolled.y).toBeCloseTo(0,0)
  expect(scrolled.height).toBe(original.height)
  await expect(page.getByRole('button', { name: '听写', exact: true })).toBeVisible()
  await page.getByRole('button', { name: '听写', exact: true }).click()
  await expect(page.getByRole('button', { name: '听写', exact: true })).toHaveAttribute('aria-pressed','true')
})
