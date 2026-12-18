import { expect } from '@playwright/test'
import { test } from './desk.fixture.js'

test('browse, filter, switch teammate and copy the full desk brief', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.setViewportSize({ width: 1360, height: 940 })
  await page.goto('/')
  await expect(page.locator('.row')).toHaveCount(6)
  await page.evaluate(() => document.fonts.ready)
  if (process.env.CAPTURE) await page.screenshot({ path: 'docs/desk.png', fullPage: true })
  await page.getByText('Shift brief', { exact: true }).click()
  await page.getByRole('button', { name: 'Plain text' }).click()
  const fullDesk = await page.getByRole('textbox', { name: 'Shift brief' }).inputValue()
  await page.keyboard.press('Escape')
  await page.getByLabel('Switch teammate').selectOption('Mira S.')
  await page.getByRole('button', { name: /Mine/ }).click()
  await expect(page.locator('.row')).toHaveCount(1)
  await page.getByText('Shift brief', { exact: true }).click()
  await page.getByText('Copy brief').click()
  await expect(page.getByRole('status')).toHaveText('Copied')
  const text = await page.evaluate(() => navigator.clipboard.readText())
  expect(text).toBe(fullDesk)
  expect(text.split('\n\n')).toHaveLength(6)
  expect(text).toContain('Nightly export')
  expect(text).toContain('Password reset links expiring early\nAccounts · Unassigned')
  expect(text).not.toContain('Missing invite emails')
  expect(text).not.toContain('SSO redirect loop')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: /Open 6/ }).click()
  await page.getByText('Filters', { exact: true }).click()
  await page.getByRole('combobox', { name: 'Priority' }).selectOption('Medium')
  await page.getByText('Apply filters').click()
  await expect(page.locator('.row')).toHaveCount(2)
  await page.getByLabel('Search handoffs').fill('absent')
  await page.getByText('Clear search and filters').click()
  await expect(page.locator('.row')).toHaveCount(6)
})

test('phone user claims an issue and posts an update that survives reload', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.locator('.row')).toHaveCount(6)
  await page.evaluate(() => document.fonts.ready)
  if (process.env.CAPTURE) await page.screenshot({ path: 'docs/mobile.png', fullPage: true })
  await page.getByRole('button', { name: /Password reset links/ }).click()
  await page.getByLabel('Change owner').selectOption('Pia C.')
  await expect(page.getByText('assigned to Pia C.')).toBeVisible()
  await page.getByLabel('Add a note').fill('The worker was 4 minutes ahead.')
  await page.getByRole('button', { name: 'Post note' }).click()
  await expect(page.getByText('The worker was 4 minutes ahead.')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: /Password reset links/ }).click()
  await expect(page.getByText('The worker was 4 minutes ahead.')).toBeVisible()
  await expect(page.getByLabel('Change owner')).toHaveValue('Pia C.')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
  await page.getByText('All handoffs').click()
  await expect(page.locator('.queue')).toBeVisible()
})

test('create, edit, resolve and reopen', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'New handoff' }).click()
  await page.getByLabel('Title', { exact: true }).fill('Broken invoice link')
  await page.getByLabel('Context', { exact: true }).fill('The link returns HTTP 410.')
  await page.getByLabel('Next step', { exact: true }).fill('Check link lifetime.')
  await page.getByText('Create handoff').click()
  await expect(page.getByRole('heading', { name: 'Broken invoice link' })).toBeVisible()
  await page.getByLabel('Edit handoff').click()
  await page.getByRole('combobox', { name: 'Priority' }).selectOption('High')
  await page.getByText('Save changes').click()
  await expect(page.getByText('updated priority')).toBeVisible()
  await page.getByRole('button', { name: 'Mark resolved' }).click()
  await page.getByLabel('Resolution', { exact: true }).fill('Regenerated the invoice.')
  await page.getByRole('dialog').getByText('Mark resolved').click()
  await page.getByRole('button', { name: 'Reopen handoff' }).click()
  await page.getByLabel('Next step', { exact: true }).fill('Investigate second report.')
  await page.getByRole('button', { name: 'Reopen', exact: true }).click()
  await expect(page.locator('.next p')).toHaveText('Investigate second report.')
})

test('a stale tab keeps the draft and shows the latest notes', async ({ page, request }) => {
  await page.goto('/')
  await page.getByLabel('Search handoffs').fill('duplicate charges')
  await page.getByLabel('Add a note').fill('Follow-up from tab two')
  const issue = (await (await request.get('/api/issues')).json()).find(row => row.title.includes('Duplicate charges'))
  await request.patch('/api/issues/' + issue.number, { data: {
    action: 'note', message: 'Already updated', version: issue.version, actor: 'Zoya A.'
  } })
  await page.getByLabel('Post note').click()
  await expect(page.getByRole('alert')).toContainText('This handoff changed')
  await expect(page.getByText('Already updated')).toBeVisible()
  await expect(page.getByLabel('Add a note')).toHaveValue('Follow-up from tab two')
})

test('an initial API failure can be retried without a page reload', async ({ page }) => {
  await page.route('**/api/issues', route => route.abort(), { times: 1 })
  await page.goto('/')
  await expect(page.getByRole('alert')).toContainText('Connection lost')
  await page.getByRole('button', { name: 'Retry connection' }).click()
  await expect(page.getByLabel('Search handoffs')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('a stale owner change loses to the first tab without adding activity', async ({ page, context }) => {
  const second = await context.newPage()
  for (const tab of [page, second]) {
    await tab.goto('/')
    await tab.getByLabel('Search handoffs').fill('Weekly report shows UTC dates')
    await expect(tab.getByLabel('Change owner')).toHaveValue('Zoya A.')
  }
  const before = await page.locator('.event').count()
  async function assign(tab, owner) {
    const result = tab.waitForResponse(response =>
      response.request().method() === 'PATCH' && response.url().includes('/api/issues/'))
    await tab.getByLabel('Change owner').selectOption(owner)
    return (await result).status()
  }

  expect(await assign(page, 'Dev K.')).toBe(200)
  expect(await assign(second, 'Mira S.')).toBe(409)
  await expect(second.getByRole('alert')).toContainText('This handoff changed')
  await expect(second.getByLabel('Change owner')).toHaveValue('Dev K.')
  await expect(second.locator('.event')).toHaveCount(before + 1)
})

test('a note submitted offline survives a failed PATCH and is saved once on retry', async ({ page, context }) => {
  const title = 'Nightly export stuck at 90%'
  const message = 'Checked the worker log. The partition is unlocked.'
  const draft = page.getByLabel('Add a note')
  const savedNote = page.locator('.timeline').getByText(message, { exact: true })
  const post = page.getByRole('button', { name: 'Post note' })
  await page.goto('/')
  await page.getByLabel('Search handoffs').fill(title)
  await draft.fill(message)

  await context.setOffline(true)
  try {
    const failed = page.waitForEvent('requestfailed', req =>
      req.method() === 'PATCH' && req.url().includes('/api/issues/'))
    await post.click()
    expect((await failed).postDataJSON().action).toBe('note')
    await expect(page.getByRole('alert')).toContainText('Connection lost')
    await expect(draft).toHaveValue(message)
    await expect(savedNote).toHaveCount(0)
  } finally {
    await context.setOffline(false)
  }

  await post.click()
  await expect(draft).toHaveValue('')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.reload()
  await page.getByLabel('Search handoffs').fill(title)
  await expect(savedNote).toHaveCount(1)
})
