import { expect, test, type Page } from '@playwright/test'
import { card, column, drag, sampleBoard, saved, titles } from './helpers'

test('a first visit creates a guest and an empty board', async ({ page }) => {
  let signups = 0
  page.on('request', (r) => { if (r.url().includes('/auth/v1/signup') && r.method() === 'POST') signups++ })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Start your board' })).toBeVisible()
  expect(signups).toBe(1)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Start your board' })).toBeVisible()
  expect(signups).toBe(1)
})

test('two guests never see each other’s tasks', async ({ browser }) => {
  const a = await (await browser.newContext()).newPage()
  const b = await (await browser.newContext()).newPage()
  for (const [page, title] of [[a, 'Task from A'], [b, 'Task from B']] as const) {
    await page.goto('/')
    await page.getByRole('button', { name: 'New task' }).first().click()
    await page.getByRole('textbox', { name: 'Title' }).fill(title)
    await page.getByRole('button', { name: 'Create task' }).click()
    await expect(card(page, title)).toBeVisible()
  }
  await a.reload()
  await b.reload()
  await expect(a.locator('li button.card')).toHaveText(['Task from A'])
  await expect(b.locator('li button.card')).toHaveText(['Task from B'])
})

test('dragging to another column saves, survives a reload and is logged', async ({ page }) => {
  await sampleBoard(page)
  const write = saved(page)
  await drag(page, card(page, 'Draw referee signal cards'), card(page, 'Tune shot timing'))
  await expect(page.locator('.card.lifted')).toBeVisible()
  await expect(column(page, 'In review')).toHaveClass(/target/)
  await page.mouse.up()
  await write
  const expected = ['Draw referee signal cards', 'Tune shot timing for younger players', 'Bigger tap targets on phones']
  expect(await titles(page, 'In review')).toEqual(expected)
  await page.reload()
  await expect(card(page, 'Draw referee')).toBeVisible()
  expect(await titles(page, 'In review')).toEqual(expected)
  await card(page, 'Draw referee').click()
  await page.getByRole('button', { name: 'Activity' }).click()
  await expect(page.getByText('Moved from In progress to In review just now')).toBeVisible()
})

test('reordering within a column works in both directions', async ({ page }) => {
  await sampleBoard(page)
  const [first, second, third] = await titles(page, 'To do')
  let write = saved(page)
  await drag(page, card(page, first!), card(page, third!), 40)
  await page.mouse.up()
  await write
  expect(await titles(page, 'To do')).toEqual([second, third, first])
  await expect(page.locator('.card.lifted')).toHaveCount(0)
  await page.waitForTimeout(350)
  write = saved(page)
  await drag(page, card(page, first!), card(page, second!), -20)
  await page.mouse.up()
  await write
  expect(await titles(page, 'To do')).toEqual([first, second, third])
})

test('other cards glide out of the way while dragging', async ({ page }) => {
  await sampleBoard(page)
  await page.waitForTimeout(400)
  // Watch every frame: a glide is short, so looking once afterwards could miss it.
  const gliding = page.evaluate(() => new Promise<boolean>((done) => {
    const stop = performance.now() + 5000
    const look = () => {
      const found = document.getAnimations().some((a) => a.effect instanceof KeyframeEffect && a.effect.target?.matches('li[data-flip]'))
      if (found || performance.now() > stop) done(found)
      else requestAnimationFrame(look)
    }
    look()
  }))
  await drag(page, card(page, 'Draw referee'), card(page, 'Tune shot timing'))
  expect(await gliding).toBe(true)
  await page.keyboard.press('Escape')
  await expect(column(page, 'In progress')).toContainText('Draw referee')
})

test('the keyboard can move a card', async ({ page }) => {
  await sampleBoard(page)
  await card(page, 'Record whistle sounds').focus()
  await page.keyboard.press('Space')
  await expect(page.locator('.card.lifted')).toBeVisible()
  await page.waitForTimeout(100) // dnd-kit starts listening for arrow keys a tick after pick-up
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByText('In review, position 2 of 3')).toBeAttached()
  await page.keyboard.press('ArrowUp')
  await expect(page.getByText('In review, position 1 of 3')).toBeAttached()
  const write = saved(page)
  await page.keyboard.press('Space')
  await write
  expect((await titles(page, 'In review'))[0]).toBe('Record whistle sounds')
})

test('search and filters combine', async ({ page }) => {
  await sampleBoard(page)
  await page.getByLabel('Filter by label').selectOption({ label: 'Bug' })
  await expect(page.locator('li button.card')).toHaveCount(2)
  await page.getByLabel('Filter by priority').selectOption('high')
  await expect(page.locator('li button.card')).toHaveCount(1)
  await page.getByRole('button', { name: /Clear filters/ }).click()
  await page.getByRole('button', { name: 'Show Jordan Lee’s tasks' }).click()
  await expect(page.locator('li button.card')).toHaveCount(3)
  await page.getByLabel('Search tasks by title').fill('whistle')
  await expect(page.locator('li button.card')).toHaveCount(1)
})

test('details, people, labels and comments all save', async ({ page }) => {
  await sampleBoard(page)
  await page.getByRole('button', { name: 'Team' }).click()
  await page.getByLabel('Name').fill('Riley Chen')
  await page.getByRole('button', { name: 'Add teammate' }).click()
  await expect(page.locator('.tag-list')).toContainText('Riley Chen')
  await page.keyboard.press('Escape')
  await card(page, 'Add volleyball rotation rules').click()
  await page.locator('.chip', { hasText: 'Riley Chen' }).click()
  await page.getByRole('combobox', { name: 'Priority', exact: true }).selectOption('high')
  await page.getByPlaceholder('Write a comment').fill('Check the six rotation spots.')
  await page.getByRole('button', { name: 'Comment', exact: true }).click()
  await expect(page.locator('.comments')).toContainText('six rotation spots')
  await page.getByRole('button', { name: 'Activity' }).click()
  await expect(page.getByText('Assigned to Riley Chen')).toBeVisible()
  await expect(page.getByText('Priority changed from Low to High')).toBeVisible()
  await page.reload()
  await expect(card(page, 'Add volleyball').locator('.avatar')).toHaveText('RC')
})

test('deleting asks first', async ({ page }) => {
  await sampleBoard(page)
  await card(page, 'Record whistle sounds').click()
  await page.getByRole('button', { name: 'Delete task' }).click()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await expect(card(page, 'Record whistle sounds')).toHaveCount(0)
  await expect(page.locator('.stats')).toContainText('8 tasks, 1 done')
})

test('a failed save puts the card back and offers a retry', async ({ page }) => {
  await sampleBoard(page)
  await page.route('**/rest/v1/tasks*', (route) => (route.request().method() === 'PATCH' ? route.abort() : route.continue()))
  await drag(page, card(page, 'Draw referee'), card(page, 'Tune shot timing'))
  await page.mouse.up()
  await expect(page.getByRole('alert')).toContainText('The task wasn’t moved.')
  await expect(column(page, 'In progress')).toContainText('Draw referee')
  await page.unroute('**/rest/v1/tasks*')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(column(page, 'In review')).toContainText('Draw referee')
})

test('a failed load explains itself and recovers', async ({ page }) => {
  await page.route('**/rest/v1/**', (route) => route.abort())
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Your board didn’t load' })).toBeVisible({ timeout: 20_000 })
  await page.unroute('**/rest/v1/**')
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(page.getByRole('heading', { name: 'Start your board' })).toBeVisible()
})

test('the chosen theme is kept', async ({ page }) => {
  await sampleBoard(page)
  await page.getByRole('button', { name: /^Customize/ }).click()
  await page.locator('.theme-option', { hasText: 'Desert' }).click()
  await expect(page.locator('html')).toHaveAttribute('style', /#fdf3e7/)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Customize theme, now Desert' })).toBeVisible()
})

const circle = (page: Page, title: string) => page.getByRole('checkbox', { name: `${title}, done`, exact: true })

test('clicking a card’s circle finishes the task, and clicking again puts it back', async ({ page }) => {
  await sampleBoard(page)
  const before = await titles(page, 'To do')
  let write = saved(page)
  await circle(page, 'Write the offside lesson for soccer').click()
  await expect(column(page, 'Done')).toContainText('Write the offside lesson')
  await expect(page.locator('.pet')).toHaveAttribute('data-act', 'cheer')
  await expect(page.getByRole('dialog')).toHaveCount(0) // it doesn't open the card
  await write
  await page.waitForTimeout(400)
  write = saved(page)
  await circle(page, 'Write the offside lesson for soccer').click()
  await write
  expect(await titles(page, 'To do')).toEqual(before)
  await page.reload()
  await expect(card(page, 'Write the offside lesson')).toBeVisible()
  expect(await titles(page, 'To do')).toEqual(before)
})

test('the circle works from the keyboard and keeps focus', async ({ page }) => {
  await sampleBoard(page)
  const toggle = circle(page, 'Draw referee signal cards')
  await toggle.focus()
  await page.keyboard.press('Space')
  await expect(column(page, 'Done')).toContainText('Draw referee')
  await expect(toggle).toBeFocused()
  await expect(toggle).toBeChecked()
  await page.keyboard.press('Space')
  await expect(column(page, 'In progress')).toContainText('Draw referee')
  await expect(toggle).not.toBeChecked()
})

test('every circle lines up with its card’s tick', async ({ page }) => {
  await sampleBoard(page)
  const gaps = await page.locator('.column li').evaluateAll((items) => items.map((li) => {
    const a = li.querySelector('.tick')!.getBoundingClientRect()
    const b = li.querySelector('.done-toggle')!.getBoundingClientRect()
    return Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top))
  }))
  expect(gaps.length).toBe(9)
  expect(Math.max(...gaps)).toBeLessThanOrEqual(1)
})
