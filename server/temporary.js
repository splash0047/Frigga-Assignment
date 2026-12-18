import { MongoMemoryServer } from 'mongodb-memory-server-core'
import { connect } from './db.js'

export async function temporaryDesk() {
  const args = process.platform === 'win32' ? [] : ['--nounixsocket']
  const mongo = await MongoMemoryServer.create({ instance: { args } })
  try {
    const { client, db } = await connect(mongo.getUri('preview'))
    return {
      db,
      async stop() {
        await client.close()
        await mongo.stop()
      }
    }
  } catch (error) {
    await mongo.stop()
    throw error
  }
}
