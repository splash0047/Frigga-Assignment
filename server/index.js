import { createApp } from './app.js'
import { connect } from './db.js'

try {
  const { client, db } = await connect()
  const port = Number(process.env.PORT || 4000)
  const server = createApp(db).listen(port, '127.0.0.1', () => {
    console.log('Handoff listening at http://127.0.0.1:' + port)
  })
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => server.close(() => client.close()))
  }
} catch (error) {
  console.error('Startup failed. Check MongoDB and .env.', error.name, error.code)
  process.exitCode = 1
}
