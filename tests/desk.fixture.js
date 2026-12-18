import { once } from 'node:events'
import { test as base } from '@playwright/test'
import { createApp } from '../server/app.js'
import { temporaryDesk } from '../server/temporary.js'
import { seed } from '../server/seed.js'

// One isolated Mongo process per worker. Each test gets a freshly seeded desk
// and a loopback port chosen by the OS. No reset endpoints in the app.
export const test = base.extend({
  desk: [async ({ browserName: _browser }, use) => {
    const desk = await temporaryDesk()
    try {
      await use(desk.db)
    } finally {
      await desk.stop()
    }
  }, { scope: 'worker', timeout: 120000 }],

  baseURL: async ({ desk }, use) => {
    await desk.collection('issues').deleteMany({})
    await desk.collection('counters').deleteMany({})
    await seed(desk)
    const server = createApp(desk).listen(0, '127.0.0.1')
    await once(server, 'listening')
    try {
      await use('http://127.0.0.1:' + server.address().port)
    } finally {
      await new Promise(resolve => server.close(resolve))
    }
  }
})
