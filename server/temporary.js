import { MongoMemoryServer } from 'mongodb-memory-server-core'
import { connect } from './db.js'

export async function temporaryDesk() {
  const args = process.platform === 'win32' ? [] : ['--nounixsocket']
  // Keep test and demo servers reproducible on hosts with restricted CPU metadata.
  const mongo = await MongoMemoryServer.create({
    binary: { version: process.env.MONGOMS_VERSION || '7.0.50' },
    instance: { args }
  })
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
