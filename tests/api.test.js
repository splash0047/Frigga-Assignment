import { test, before, after, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import request from 'supertest'
import { temporaryDesk } from '../server/temporary.js'
import { createApp } from '../server/app.js'
import { seed } from '../server/seed.js'

let stop, db, api
before(async () => {
  const desk = await temporaryDesk()
  stop = desk.stop
  db = desk.db
  api = request(createApp(db))
})
beforeEach(async () => {
  await db.collection('issues').deleteMany({})
})
after(async () => stop?.())

const route = '/api/issues'
const actor = 'Pia C.'
const sample = {
  title: '  Missed emails  ', area: 'Notifications', priority: 'High', owner: null,
  actor, context: 'Two users reported this.', nextStep: 'Look in the queue.'
}
const create = () => api.post(route).send(sample).expect(201)
const change = (issue, data) => api.patch(route + '/' + issue.number).send({ actor, version: issue.version, ...data })

test('the seed preserves existing data', async () => {
  assert.equal(await seed(db), true)
  assert.equal(await seed(db), false)
  assert.equal(await db.collection('issues').countDocuments(), 8)
})

test('create, claim, edit, note, resolve and reopen persist with a history', async () => {
  const { body: first } = await create()
  assert.equal(first.title, 'Missed emails')
  const { body: claimed } = await change(first, { action: 'assign', owner: actor }).expect(200)
  const { context: _context, ...fields } = sample
  const { body: edited } = await change(claimed, { ...fields, owner: actor, priority: 'Low', action: 'edit' }).expect(200)
  const { body: noted } = await change(edited, { action: 'note', message: 'No backlog.' }).expect(200)
  const { body: done } = await change(noted, { action: 'resolve', message: 'Fixed SPF.' }).expect(200)
  assert.equal(done.status, 'resolved')
  await change(done, { action: 'note', message: 'More' }).expect(409)
  await change(done, { action: 'reopen', nextStep: 'Check DKIM.' }).expect(200)
  const { body: [current] } = await api.get(route).expect(200)
  assert.equal(current.version, 6)
  assert.equal(current.history.length, 6)
  assert.equal(current.history[4].message, 'Fixed SPF.')
  assert.equal(current.owner, actor)
  assert.equal(current.nextStep, 'Check DKIM.')
  assert.equal(current.priority, 'Low')
  assert.equal(current.status, 'open')
})

test('invalid requests never create a record', async () => {
  for (const bad of [{ title: '  ' }, { owner: 'Unknown' }, { priority: 'urgent' }, { area: {} },
    { context: 'x'.repeat(1001) }, { status: 'resolved' }, { $set: {} }]) {
    await api.post(route).send({ ...sample, ...bad }).expect(400)
  }
  await api.post(route).set('Content-Type', 'application/json').send('{').expect(400)
  await api.post(route).send({ context: 'x'.repeat(20000) }).expect(413)
  assert.deepEqual((await api.get(route)).body, [])
})

test('malformed and missing IDs differ, no-op changes and illegal state changes fail', async () => {
  const { body } = await create()
  await api.patch(route + '/a').send({}).expect(400)
  await change({ number: 0, version: 1 }, { action: 'assign', owner: actor }).expect(404)
  await change(body, { action: 'assign', owner: null }).expect(400)
  await change(body, { action: 'reopen', nextStep: 'Retry' }).expect(409)
  await change(body, { action: 'resolve', message: ' ' }).expect(400)
  assert.equal((await api.get(route)).body[0].version, 1)
})

test('two competing claims produce exactly one new event', async () => {
  const { body } = await create()
  const results = await Promise.all([actor, 'Dev K.'].map(owner => change(body, { action: 'assign', owner })))
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409])
  const stored = await db.collection('issues').findOne({ number: body.number })
  assert.equal(stored.owner, results.find(r => r.status === 200).body.owner)
  assert.equal(stored.history.length, 2)
  const conflict = results.find(r => r.status === 409).body
  assert.equal(conflict.current.owner, stored.owner)
  assert.equal(conflict.current.version, 2)
})

test('concurrent inserts receive distinct desk numbers', async () => {
  const responses = await Promise.all(Array.from({ length: 8 }, create))
  assert.equal(new Set(responses.map(r => r.body.number)).size, 8)
})

test('a stale edit returns the newest issue and cannot overwrite its owner', async () => {
  const { body: first } = await create()
  const { body: saved } = await change(first, { action: 'assign', owner: actor }).expect(200)
  const { context: _context, ...fields } = sample
  const { body: conflict } = await change(first, { ...fields, action: 'edit', title: 'New title' }).expect(409)
  assert.deepEqual(conflict.current, saved)
  const { body: rows } = await api.get(route).expect(200)
  assert.deepEqual(rows, [saved])
})
