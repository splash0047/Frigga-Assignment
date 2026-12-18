// Three-way comparison: start with my draft, bring in untouched fields from
// the server and call out edits to the same field for explicit review.
export function reviewChanges(mode, original, draft, current) {
  const values = { ...draft }
  const conflicts = []
  if (mode === 'edit') {
    for (const field of Object.keys(draft)) {
      if (original[field] === draft[field]) {
        values[field] = current[field]
      } else if (current[field] !== original[field] && current[field] !== draft[field]) {
        conflicts.push(field)
      }
    }
  }
  return {
    mode, base: current, values, conflicts,
    blocked: current.status !== original.status,
    lastEvent: current.history.at(-1)
  }
}
