import { expect, test, type Page } from '@playwright/test'
import { card, column, drag, sampleBoard, saved } from './helpers'

const pet = (page: Page) => page.locator('.pet')

/** Controls and text in the header and filter row whose box touches the pet's lane. */
const covered = (page: Page) =>
  page.evaluate(() => {
    const lane = document.querySelector('.pet-lane')!
    const a = lane.getBoundingClientRect()
    const others = document.querySelectorAll('.header h1, .stats > *, .header-actions *, .filters > *, main, .customize')
    const hits = [...others].filter((el) => {
      const b = el.getBoundingClientRect()
      return a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5
    })
    return { hits: hits.map((el) => el.className || el.tagName), clips: getComputedStyle(lane).overflow, width: a.width }
  })

test('the pet has space of its own at every window size', async ({ page }) => {
  await sampleBoard(page)
  for (const width of [320, 360, 390, 600, 721, 800, 1080, 1440, 1920]) {
    await page.setViewportSize({ width, height: 800 })
    const lane = await covered(page)
    expect(lane.hits, `at ${width}px`).toEqual([])
    expect(lane.clips).toBe('hidden')
    expect(lane.width).toBeGreaterThanOrEqual(56)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('the pet can be carried, but not out of its lane', async ({ page }) => {
  await sampleBoard(page)
  const box = (await pet(page).boundingBox())!
  await page.mouse.move(box.x + 28, box.y + 30)
  await page.mouse.down()
  await expect(pet(page)).toHaveAttribute('data-act', 'held')
  await page.mouse.move(5000, 600, { steps: 8 })
  const lane = (await page.locator('.pet-lane').boundingBox())!
  const held = (await pet(page).boundingBox())!
  expect(held.x + held.width).toBeLessThanOrEqual(lane.x + lane.width + 0.5)
  expect(held.y).toBeGreaterThanOrEqual(lane.y)
  await page.mouse.up()
  await expect(pet(page)).toHaveAttribute('data-act', 'idle')
})

test('the pet celebrates a finished task, but not loading the board', async ({ page }) => {
  await sampleBoard(page)
  await expect(pet(page)).not.toHaveAttribute('data-act', 'cheer')
  const write = saved(page)
  await drag(page, card(page, 'Draw referee'), card(page, 'Ship the pickleball'))
  await page.mouse.up()
  await expect(pet(page)).toHaveAttribute('data-act', 'cheer')
  await write
  await expect(column(page, 'Done')).toContainText('Draw referee')
  await page.reload()
  await expect(card(page, 'Draw referee')).toBeVisible()
  await expect(pet(page)).not.toHaveAttribute('data-act', 'cheer')
})

test('the pet can be switched off, and stays off', async ({ page }) => {
  await sampleBoard(page)
  const toggle = page.getByRole('switch', { name: /^Pet/ })
  await page.getByRole('button', { name: /^Customize/ }).click()
  await toggle.click()
  await expect(pet(page)).toHaveCount(0)
  await page.reload()
  await expect(card(page, 'Draw referee')).toBeVisible()
  await expect(pet(page)).toHaveCount(0)
  await page.getByRole('button', { name: /^Customize/ }).click()
  await toggle.click()
  await expect(pet(page)).toBeVisible()
})
