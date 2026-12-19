import serverless from 'serverless-http'
import { createApp } from '../../server/app.js'
import { connectDemo } from '../../server/guest.js'

// Reuse the driver pool on warm invocations. A failed cold start must be retryable.
export function createHandler(openDatabase) {
  let ready
  return async function handle(event, context) {
    context.callbackWaitsForEmptyEventLoop = false
    ready ??= openDatabase().then(db => serverless(createApp(db, { guest: true }))).catch(error => {
      ready = undefined
      throw error
    })
    try {
      const serve = await ready
      const path = event.path.replace(/^\/\.netlify\/functions\/api(?=\/|$)/, '/api')
      return await serve({ ...event, path }, context)
    } catch (error) {
      // Connection strings and driver messages may contain credentials.
      console.error('Handoff API unavailable', error.name, error.code)
      return {
        statusCode: 503,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
        body: JSON.stringify({ error: 'The demo database is unavailable. Please retry shortly.' })
      }
    }
  }
}

export const handler = createHandler(() => connectDemo(process.env.MONGODB_URI))
