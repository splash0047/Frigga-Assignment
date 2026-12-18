import { connect } from './db.js'
import { seed } from './seed.js'

const { client, db } = await connect()
try {
  console.log(await seed(db) ? 'Added eight example handoffs.' : 'Skipped. The desk already has handoffs.')
} finally {
  await client.close()
}
