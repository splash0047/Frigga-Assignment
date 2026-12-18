import { priorities } from '../team.js'

export const emptyFilters = { priority: '', owner: '', area: '' }

export function matches(item, query, filters) {
  const haystack = ['#' + item.number, item.title, item.area, item.owner || 'Unassigned',
    item.nextStep, ...item.history.map(event => event.message)].join(' ').toLowerCase()
  return haystack.includes(query.trim().toLowerCase()) &&
    Object.entries(filters).every(([key, value]) => !value || (item[key] ?? 'Unassigned') === value)
}

export function byPriority(open) {
  return [...open].sort((a, b) => priorities.indexOf(a.priority) - priorities.indexOf(b.priority))
}

export function buildBrief(open) {
  return byPriority(open).map(issue => [
    '#' + issue.number + ' [' + issue.priority + '] ' + issue.title,
    issue.area + ' · ' + (issue.owner || 'Unassigned'),
    'Next: ' + issue.nextStep
  ].join('\n')).join('\n\n')
}

export function age(iso, now) {
  const minutes = Math.floor((now - Date.parse(iso)) / 60000)
  if (minutes < 1) return 'Just now'
  if (minutes < 60) return minutes + 'm ago'
  if (minutes < 1440) return Math.floor(minutes / 60) + 'h ago'
  return Math.floor(minutes / 1440) + 'd ago'
}
