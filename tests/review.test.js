import { test } from 'node:test'
import assert from 'node:assert/strict'
import { reviewChanges } from '../client/review.js'

const original = { status: 'open', title: 'Email', priority: 'High', owner: null }
const current = { ...original, owner: 'Pia C.', title: 'Late email', history: [{ actor: 'Pia C.' }] }

test('review keeps local edits and brings in untouched fields', () => {
  const draft = { title: 'Mail delay', priority: 'Low', owner: null }
  const review = reviewChanges('edit', original, draft, current)
  assert.deepEqual(review.values, { ...draft, owner: 'Pia C.' })
  assert.deepEqual(review.conflicts, ['title'])
  assert.equal(review.blocked, false)
})

test('matching edits do not conflict and a changed status blocks a stale resolution', () => {
  const same = reviewChanges('edit', original, { title: current.title }, current)
  assert.deepEqual(same.conflicts, [])
  const stale = reviewChanges('resolve', original, { message: 'Fixed' }, { ...current, status: 'resolved' })
  assert.equal(stale.blocked, true)
  assert.equal(stale.values.message, 'Fixed')
})
