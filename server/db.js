import { existsSync } from 'node:fs'
import { MongoClient } from 'mongodb'

if (existsSync('.env')) process.loadEnvFile()

export async function connect(uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/handoff') {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000 })
  try {
    await client.connect()
    const db = client.db()
    await db.collection('issues').createIndex({ number: 1 }, { unique: true })
    await db.collection('issues').createIndex({ updatedAt: -1, number: -1 })
    return { client, db }
  } catch (error) {
    await client.close()
    throw error
  }
}
