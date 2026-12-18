import { z } from 'zod'
import { areas, members, priorities } from '../team.js'

const text = max => z.string().trim().min(1, 'Enter some text.').max(max)
const person = z.enum(members)
const info = {
  title: text(90),
  area: z.enum(areas),
  priority: z.enum(priorities),
  owner: person.nullable(),
  nextStep: text(300)
}

export const createSchema = z.strictObject({ ...info, actor: person, context: text(1000) })
const revision = { actor: person, version: z.int().positive() }
export const changeSchema = z.discriminatedUnion('action', [
  z.strictObject({ ...revision, action: z.literal('edit'), ...info }),
  z.strictObject({ ...revision, action: z.literal('assign'), owner: person.nullable() }),
  z.strictObject({ ...revision, action: z.literal('note'), message: text(1000) }),
  z.strictObject({ ...revision, action: z.literal('resolve'), message: text(1000) }),
  z.strictObject({ ...revision, action: z.literal('reopen'), nextStep: info.nextStep })
])

export function newIssue({ actor, context, ...fields }, number, date = new Date()) {
  return {
    ...fields, number, status: 'open', updatedAt: date, version: 1,
    history: [{ actor, action: 'created', message: context, date }]
  }
}

// Keep the activity and current state in one document so each change is atomic.
export function makeChange(issue, input, date = new Date()) {
  const { action, actor, message, version: _version, ...fields } = input
  const event = { actor, date }
  switch (action) {
    case 'note':
      event.message = message
      break
    case 'assign':
      if (issue.owner === fields.owner) return null
      event.action = fields.owner ? 'assigned to ' + fields.owner : 'cleared the owner'
      break
    case 'edit': {
      const labels = { title: 'title', area: 'area', priority: 'priority', owner: 'owner', nextStep: 'next step' }
      const changed = Object.keys(fields).filter(key => fields[key] !== issue[key])
      if (!changed.length) return null
      event.action = 'updated ' + changed.map(key => labels[key]).join(', ')
      break
    }
    case 'resolve':
      fields.status = 'resolved'
      event.action = 'resolved'
      event.message = message
      break
    case 'reopen':
      fields.status = 'open'
      event.action = 'reopened'
      event.message = fields.nextStep
      break
  }
  return {
    $set: { ...fields, updatedAt: date },
    $inc: { version: 1 },
    $push: { history: event }
  }
}

export async function insertIssue(db, input, date) {
  const counter = await db.collection('counters').findOneAndUpdate(
    { _id: 'handoff' }, { $inc: { value: 1 } }, { upsert: true, returnDocument: 'after' }
  )
  const issue = newIssue(input, 1000 + counter.value, date)
  await db.collection('issues').insertOne(issue)
  return issue
}
