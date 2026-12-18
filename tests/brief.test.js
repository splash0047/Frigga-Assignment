import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildBrief } from '../client/desk.js'

test('brief sorts a copy by urgency and labels unassigned work', () => {
  const open = [
    { number: 7, priority: 'Low', title: 'Docs', area: 'Platform', owner: 'Mira S.', nextStep: 'Proofread' },
    { number: 8, priority: 'High', title: 'Timeout', area: 'Payments', owner: null, nextStep: 'Trace retries' },
    { number: 9, priority: 'Medium', title: 'Invite', area: 'Accounts', owner: 'Dev K.', nextStep: 'Check mail' }
  ]
  const entries = buildBrief(open).split('\n\n')
  assert.deepEqual(entries.map(entry => entry.split('\n')[0]), [
    '#8 [High] Timeout', '#9 [Medium] Invite', '#7 [Low] Docs'
  ])
  assert.equal(entries[0], '#8 [High] Timeout\nPayments · Unassigned\nNext: Trace retries')
  assert.deepEqual(open.map(issue => issue.number), [7, 8, 9])
})
