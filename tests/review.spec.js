import { readFile } from 'node:fs/promises'
import { expect } from '@playwright/test'
import { test } from './desk.fixture.js'

test('editor preserves a draft, accepts a new owner and requires review for a shared field', async ({ page, context }) => {
  const other = await context.newPage()
  for (const tab of [page, other]) {
    await tab.goto('/')
    await tab.getByLabel('Edit handoff').click()
  }
  const mine = page.getByRole('dialog')
  const theirs = other.getByRole('dialog')
  await mine.getByLabel('Next step').fill('Call the customer.')
  await mine.getByLabel('Title').fill('Duplicate UPI charge')
  await theirs.getByRole('combobox', { name: 'Owner' }).selectOption('Dev K.')
  await theirs.getByLabel('Next step').fill('Get the transaction ID.')
  await theirs.getByText('Save changes').click()
  await expect(theirs).toHaveCount(0)

  await mine.getByText('Save changes').click()
  await expect(mine.getByRole('alert')).toContainText('Get the transaction ID.')
  await expect(mine.getByLabel('Next step')).toHaveValue('Call the customer.')
  await expect(mine.getByRole('combobox', { name: 'Owner' })).toHaveValue('Dev K.')
  await mine.getByText('Save changes').click()
  await expect(mine).toBeVisible()
  await mine.getByLabel('Next step').fill('Call the customer for the transaction ID.')
  await mine.getByRole('checkbox').check()
  await mine.getByText('Save changes').click()
  await expect(mine).toHaveCount(0)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Duplicate UPI charge' })).toBeVisible()
  await expect(page.getByLabel('Change owner')).toHaveValue('Dev K.')
  await expect(page.locator('.next p')).toHaveText('Call the customer for the transaction ID.')
})

test('a resolution in another tab blocks the old editor but keeps its text', async ({ page, context }) => {
  const other = await context.newPage()
  await page.goto('/')
  await page.getByLabel('Edit handoff').click()
  await page.getByRole('textbox', { name: 'Next step' }).fill('Check the gateway.')
  await other.goto('/')
  await other.getByText('Mark resolved').click()
  await other.getByLabel('Resolution', { exact: true }).fill('Refund approved.')
  await other.getByRole('dialog').getByText('Mark resolved').click()
  await expect(other.getByText('Reopen handoff')).toBeVisible()
  await page.getByText('Save changes').click()
  await expect(page.getByRole('alert')).toContainText('now resolved')
  await expect(page.getByText('Save changes')).toBeDisabled()
  await expect(page.getByRole('textbox', { name: 'Next step' })).toHaveValue('Check the gateway.')
})

test('opening a brief fetches another teammate’s new issue and downloads the preview text', async ({ page, request }) => {
  await page.goto('/')
  await expect(page.locator('.row')).toHaveCount(6)
  const result = await request.post('/api/issues', { data: {
    title: 'New delivery delay', area: 'Notifications', priority: 'High', owner: null,
    actor: 'Dev K.', context: 'Two reports', nextStep: 'Check the queue.'
  } })
  expect(result.status()).toBe(201)
  await page.getByText('Shift brief', { exact: true }).click()
  const brief = page.getByRole('dialog')
  await expect(brief.getByRole('listitem')).toHaveCount(7)
  await expect(brief.getByRole('listitem').first()).toContainText('New delivery delay')
  await brief.getByText('Plain text').click()
  const text = await brief.getByRole('textbox').inputValue()
  expect(text).toContain('New delivery delay')
  const pending = page.waitForEvent('download')
  await brief.getByLabel('Download brief').click()
  const download = await pending
  expect(await readFile(await download.path(), 'utf8')).toBe(text)
})

test('a failed refresh never offers a stale brief for copying', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.row')).toHaveCount(6)
  await page.route('**/api/issues', route => route.abort(), { times: 1 })
  await page.getByText('Shift brief', { exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Connection lost')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.getByText('Shift brief', { exact: true }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('whitespace-only text is rejected and can be corrected without retyping the form', async ({ page }) => {
  await page.goto('/')
  await page.getByText('New handoff').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Title').fill('   ')
  await dialog.getByLabel('Context').fill('First report')
  await dialog.getByLabel('Next step').fill('Check logs')
  await dialog.getByText('Create handoff').click()
  await expect(dialog.getByLabel('Title')).toBeFocused()
  await dialog.getByLabel('Title').fill('Email delay')
  await dialog.getByText('Create handoff').click()
  await expect(page.getByRole('heading', { name: 'Email delay' })).toBeVisible()
})
