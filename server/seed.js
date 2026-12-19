import { createSchema, makeChange, newIssue } from './issues.js'
import { members } from '../team.js'

const [pia, mira, dev, zoya] = members
const ago = minutes => new Date(Date.now() - minutes * 60000)

const examples = [
  ['Missing invite emails', 'Notifications', 'Low', mira, 280,
    'New team members didn’t receive their invitations.', 'Check delivery logs.', 'Resent invites after clearing the bounce list. Both arrived.'],
  ['SSO redirect loop', 'Accounts', 'High', dev, 230,
    'Only one tenant reported a redirect loop.', 'Check their callback URL.', 'Corrected a trailing slash. The admin confirmed sign-in works.'],
  ['Weekly report shows UTC dates', 'Reporting', 'Low', zoya, 185,
    'An account set to IST sees Sunday’s last six hours on Monday’s report.', 'Compare the CSV against the dashboard for a full week.'],
  ['Update the webhook retry guide', 'Integrations', 'Low', pia, 125,
    'The docs still say we retry three times. The worker now retries five times.', 'Confirm the retry intervals with Dev before publishing.'],
  ['Password reset links expiring early', 'Accounts', 'Medium', null, 58,
    'Two users opened links within five minutes and saw an expiry error.', 'Check clock skew on the auth worker.'],
  ['Nightly export stuck at 90%', 'Reporting', 'Medium', dev, 42,
    'The job has been waiting on the last partition since midnight.', 'Check for a lock before restarting the job.'],
  ['Elevated latency on EU cluster', 'Platform', 'High', pia, 24,
    'The p95 crossed 850 ms after the last rollout. Error rates are stable.', 'Compare p95 by availability zone and decide whether to roll back.'],
  ['Duplicate charges on checkout', 'Payments', 'High', mira, 47,
    'Three customers reported a second charge after retrying checkout. All three used UPI.', 'Check the gateway logs for duplicate payment IDs before issuing refunds.']
]

export function sampleIssues() {
  return examples.map(([title, area, priority, owner, age, context, nextStep, resolution], index) => {
    const actor = owner || mira
    const fields = createSchema.parse({ title, area, priority, owner, context, nextStep, actor })
    const issue = newIssue(fields, 1001 + index, ago(age))
    if (resolution) apply(issue, { actor, action: 'resolve', message: resolution }, ago(age - 15))
    if (title === 'Duplicate charges on checkout') {
      const note = { actor: dev, action: 'note', message: 'I found two matching retries in the API logs. Waiting on the gateway trace for the third.' }
      apply(issue, note, ago(8))
    }
    return issue
  })
}

function apply(issue, action, date) {
  const { $set, $inc, $push } = makeChange(issue, action, date)
  Object.assign(issue, $set)
  issue.version += $inc.version
  issue.history.push($push.history)
}

export async function seed(db) {
  const issues = db.collection('issues')
  if (await issues.findOne()) return false
  const rows = sampleIssues()
  const counter = await db.collection('counters').findOneAndUpdate(
    { _id: 'handoff' }, { $inc: { value: rows.length } }, { upsert: true, returnDocument: 'before' }
  )
  for (const row of rows) row.number += counter?.value ?? 0
  await issues.insertMany(rows)
  return true
}
