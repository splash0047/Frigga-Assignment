import { createApp } from './app.js'
import { seed } from './seed.js'
import { temporaryDesk } from './temporary.js'

// Use a throwaway database for browser tests and local walkthroughs.
const { db, stop } = await temporaryDesk()
await seed(db)
const port = Number(process.env.DEMO_PORT || 4100)
const server = createApp(db).listen(port, '127.0.0.1', () => {
  console.log('Temporary demo at http://127.0.0.1:' + port + ' — stopping resets the data.')
})
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(stop))
}
