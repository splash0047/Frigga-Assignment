import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { MongoMemoryServer } from 'mongodb-memory-server-core'
import { connectDemo } from '../server/guest.js'
import { createHandler } from '../netlify/functions/api.mjs'

let mongo, db
const handler = createHandler(async () => {
  db = await connectDemo(mongo.getUri('demo'))
  return db
})
before(async () => {
  mongo = await MongoMemoryServer.create({
    binary: { version: process.env.MONGOMS_VERSION || '7.0.50' },
    instance: { args: process.platform === 'win32' ? [] : ['--nounixsocket'] }
  })
})
after(async () => {
  await db?.client.close()
  await mongo?.stop()
})

async function call(path, cookie, httpMethod = 'GET', data, serve = handler) {
  const res = await serve({
    path, httpMethod, headers: { cookie, 'content-type': 'application/json' },
    body: data ? JSON.stringify(data) : null
  }, {})
  const set = res.headers['set-cookie'] || res.multiValueHeaders?.['set-cookie']?.[0]
  return { status: res.statusCode, body: JSON.parse(res.body), set, cookie: set?.split(';')[0] }
}

const route = '/api/issues'
const actor = 'Pia C.'

test('an unconfigured function returns JSON and can retry a failed cold start', async () => {
  let fail = true
  const retry = createHandler(() => fail ? connectDemo(undefined) : Promise.resolve(db))
  const failure = await call(route, undefined, 'GET', null, retry)
  assert.equal(failure.status, 503)
  assert.match(failure.body.error, /database/)
  await call(route)
  fail = false
  const first = await call(route, undefined, 'GET', null, retry)
  assert.equal(first.status, 200)
  assert.match(first.set, /HttpOnly/)
  assert.match(first.set, /Secure/)
  assert.equal(first.body.length, 8)
  assert.equal(first.body.filter(row => row.status === 'open').length, 6)
  assert.ok(first.body.every(row => !('deskId' in row)))
})

test('Netlify requests preserve edits, isolate guests and reject stale changes', async () => {
  const a = await call('/.netlify/functions/api/issues')
  const b = await call(route)
  assert.notEqual(a.cookie, b.cookie)
  const input = { actor, title: 'Export delay', context: 'No file', nextStep: 'Check job',
    priority: 'High', area: 'Reporting', owner: null }
  assert.equal((await call(route, undefined, 'POST', input)).status, 403)
  const added = await call(route, a.cookie, 'POST', input)
  assert.equal(added.status, 201)
  const url = route + '/' + added.body.number
  const claim = { actor, action: 'assign', owner: actor, version: 1 }
  assert.equal((await call(url, b.cookie, 'PATCH', claim)).status, 404)
  assert.equal((await call(url, a.cookie, 'PATCH', claim)).status, 200)
  assert.equal((await call(url, a.cookie, 'PATCH', claim)).status, 409)
  const rows = (await call(route, a.cookie)).body
  assert.equal(rows.length, 9)
  assert.equal(rows[0].owner, actor)
  assert.equal((await call(route, b.cookie)).body.length, 8)
})

test('expired desks reject writes and a new visit starts fresh', async () => {
  const { cookie } = await call(route)
  const key = { _id: cookie.split('=')[1] }
  const desks = db.collection('demoDesks')
  await desks.updateOne(key, { $set: { writes: 100 } })
  assert.equal((await call(route, cookie, 'POST', {})).status, 429)
  await desks.updateOne(key, { $set: { expiresAt: new Date(0) } })
  assert.equal((await call(route, cookie, 'POST', {})).status, 403)
  const fresh = await call(route, cookie)
  assert.notEqual(fresh.cookie, cookie)
  assert.equal(fresh.body.length, 8)
})
