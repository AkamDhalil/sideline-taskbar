import { expect, test } from '@playwright/test'
import { card, column, sampleBoard, saved } from './helpers'

test('a long press drags a card on a phone', async ({ page }) => {
  await sampleBoard(page)
  const box = (await card(page, 'Write the offside lesson').boundingBox())!
  const [x, y] = [box.x + 80, box.y + 30]
  const cdp = await page.context().newCDPSession(page)
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', px = 0) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: px, y }] })
  await touch('touchStart', x)
  await page.waitForTimeout(260)
  await expect(page.locator('.card.lifted')).toBeVisible()
  for (let i = 1; i <= 10; i++) await touch('touchMove', x + i * 22)
  await expect(column(page, 'In progress')).toHaveClass(/target/)
  const write = saved(page)
  await touch('touchEnd')
  await write
  await expect(column(page, 'In progress')).toContainText('Write the offside lesson')
})

test('the page itself never scrolls sideways', async ({ page }) => {
  await sampleBoard(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('tapping a circle finishes a task on a phone', async ({ page }) => {
  await sampleBoard(page)
  const circle = page.getByRole('checkbox', { name: /^Write the offside lesson/ })
  const box = (await circle.boundingBox())!
  await page.touchscreen.tap(box.x - 6, box.y + box.height + 5) // a near miss still counts
  await expect(column(page, 'Done')).toContainText('Write the offside lesson')
})
