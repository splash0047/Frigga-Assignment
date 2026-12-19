import { randomUUID } from 'node:crypto'
import { MongoClient } from 'mongodb'
import { sampleIssues } from './seed.js'

const lifetime = 24 * 60 * 60 * 1000
const cookie = '__Host-handoff'

export async function connectDemo(uri) {
  if (!uri) {
    throw Object.assign(new Error('Hosted MongoDB URI required'), { code: 'CHECK_MONGODB_URI' })
  }
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5000, maxPoolSize: 5 })
  try {
    await client.connect()
    const db = client.db()
    await Promise.all([
      db.collection('demoDesks').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection('demoIssues').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection('demoIssues').createIndex({ deskId: 1, number: 1 }, { unique: true })
    ])
    return db
  } catch (error) {
    await client.close()
    throw error
  }
}

// The hosted demo has its own collections. Neither the actor nor a request
// body can select a desk. Only the browser that received its cookie can edit it.
export function guestDesk(db) {
  const desks = db.collection('demoDesks')
  return async (req, res, next) => {
    const id = req.headers.cookie?.split(/;\s*/).find(pair => pair.startsWith(cookie + '='))?.slice(cookie.length + 1)
    const filter = { _id: id, expiresAt: { $gt: new Date() } }
    const read = req.method === 'GET'
    let desk
    if (id && /^[0-9a-f-]{36}$/.test(id)) {
      desk = read ? await desks.findOne(filter) : await desks.findOneAndUpdate(
        { ...filter, writes: { $lt: 100 } },
        { $inc: req.method === 'POST' ? { writes: 1, number: 1 } : { writes: 1 } },
        { returnDocument: 'after' }
      )
      if (!desk && !read && await desks.findOne(filter)) {
        return res.status(429).json({ error: 'This demo has reached its 100-write limit.' })
      }
    }
    if (!desk) {
      if (!read) return res.status(403).json({ error: 'Open a fresh demo before saving. Allow cookies and reload.' })
      const rows = sampleIssues()
      const expiresAt = new Date(Date.now() + lifetime)
      desk = { _id: randomUUID(), expiresAt, writes: 0, number: 1000 + rows.length }
      await db.collection('demoIssues').insertMany(rows.map(row => ({ ...row, deskId: desk._id, expiresAt })))
      await desks.insertOne(desk)
      res.cookie(cookie, desk._id, { secure: true, httpOnly: true, sameSite: 'lax', maxAge: lifetime, path: '/' })
    }
    req.desk = desk
    next()
  }
}
