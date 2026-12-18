import express from 'express'
import { ZodError } from 'zod'
import { changeSchema, createSchema, insertIssue, makeChange } from './issues.js'

export function createApp(db) {
  const app = express()
  const issues = db.collection('issues')
  app.disable('x-powered-by')
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store')
    next()
  }, express.json({ limit: '16kb' }))

  app.get('/api/issues', async (req, res) => {
    const items = await issues.find().sort({ updatedAt: -1, number: -1 }).toArray()
    res.json(items)
  })

  app.post('/api/issues', async (req, res) => {
    const input = createSchema.parse(req.body)
    res.status(201).json(await insertIssue(db, input))
  })

  app.patch('/api/issues/:number', async (req, res) => {
    const number = Number(req.params.number)
    if (!/^\d+$/.test(req.params.number) || !Number.isSafeInteger(number)) {
      return res.status(400).json({ error: 'Invalid handoff number.' })
    }
    const input = changeSchema.parse(req.body)
    const issue = await issues.findOne({ number })
    if (!issue) return res.status(404).json({ error: 'Handoff not found.' })

    const conflict = current => res.status(409).json({
      error: 'This handoff changed. Review the latest version before saving.',
      current
    })
    if (issue.version !== input.version) return conflict(issue)
    const canChange = issue.status === 'resolved' ? input.action === 'reopen' : input.action !== 'reopen'
    if (!canChange) {
      return res.status(409).json({ error: 'Only resolved handoffs can be reopened. Other changes require an open handoff.' })
    }
    const update = makeChange(issue, input)
    if (!update) return res.status(400).json({ error: 'Nothing changed.' })

    // Another tab may have saved between the read and the write.
    const saved = await issues.findOneAndUpdate(
      { number, version: input.version }, update, { returnDocument: 'after' }
    )
    if (!saved) return conflict(await issues.findOne({ number }))
    res.json(saved)
  })

  app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown API route.' }))
  app.use(express.static('dist'))
  app.use((err, req, res, _next) => {
    if (err instanceof ZodError) {
      const first = err.issues[0]
      return res.status(400).json({ error: [first.path.join('.'), first.message].filter(Boolean).join(' – ') })
    }
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large.' })
    if (err.status >= 400 && err.status < 500) return res.status(400).json({ error: 'Invalid request body.' })
    console.error('Request failed', err.name, err.code)
    res.status(500).json({ error: 'Could not reach the shift log. Please retry.' })
  })
  return app
}
