import { expect, type Locator, type Page } from '@playwright/test'

export const column = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
export const card = (page: Page, title: string) => page.locator('li button.card', { hasText: title })
export const titles = (page: Page, name: string) => column(page, name).locator('li .card-title').allTextContents()

export async function sampleBoard(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Load example board' }).click()
  await expect(card(page, 'Draw referee signal cards')).toBeVisible()
}

/** Resolves once a write to the tasks table has been answered. */
export const saved = (page: Page) =>
  page.waitForResponse((r) => r.url().includes('/rest/v1/tasks') && r.request().method() === 'PATCH')

export async function drag(page: Page, from: Locator, to: Locator, offsetY = 0) {
  const a = (await from.boundingBox())!
  const b = (await to.boundingBox())!
  await page.mouse.move(a.x + a.width / 2, a.y + 20)
  await page.mouse.down()
  await page.mouse.move(b.x + b.width / 2, b.y + 20 + offsetY, { steps: 14 })
  await page.mouse.move(b.x + b.width / 2, b.y + 21 + offsetY)
}
