import { members, areas, priorities } from '../team.js'
import { Modal } from './Parts.jsx'

const labels = {
  new: ['New handoff', 'Create handoff'],
  edit: ['Edit handoff', 'Save changes'],
  resolve: ['Resolve handoff', 'Mark resolved'],
  reopen: ['Reopen handoff', 'Reopen'],
  filters: ['Filter handoffs', 'Apply filters']
}

function ChangeNotice({ dialog }) {
  const { base, lastEvent, conflicts, blocked } = dialog
  const names = { title: 'Title', priority: 'Priority', area: 'Area', owner: 'Owner', nextStep: 'Next step' }
  if (blocked) return <div role="alert">
    This issue is now {base.status}. Copy any text you want to keep before closing.
  </div>
  return <div className="review" role="alert">
    <strong>This handoff changed</strong>
    <p>{lastEvent.actor} {lastEvent.action || 'added a note'}. Review the updated form before saving.</p>
    {lastEvent.message && <blockquote>{lastEvent.message}</blockquote>}
    {conflicts.length > 0 && <>
      <p>You edited the same fields. Here are the latest saved values.</p>
      {conflicts.map(field => <p key={field}><b>{names[field]}</b> — {base[field] ?? 'Unassigned'}</p>)}
      <label><input type="checkbox" required /> I reviewed the differences</label>
    </>}
  </div>
}

export function Editor({ dialog, filters, save, close, busy, error }) {
  const { mode, values: item, lastEvent, blocked } = dialog
  const filtering = mode === 'filters'
  const editing = mode === 'edit' || mode === 'new'
  const [title, submit] = labels[mode]
  const values = filtering ? filters : item
  function handleSubmit(event) {
    event.preventDefault()
    if (blocked || busy) return
    const data = Object.fromEntries(new FormData(event.currentTarget))
    for (const key of ['title', 'context', 'message', 'nextStep']) {
      if (!(key in data)) continue
      data[key] = data[key].trim()
      if (!data[key]) {
        const field = event.currentTarget.elements.namedItem(key)
        field.setCustomValidity('Enter text other than spaces.')
        field.reportValidity()
        return
      }
    }
    if (!filtering && data.owner === '') data.owner = null
    save(data)
  }
  return <Modal title={title} close={close} busy={busy}>
    <form key={dialog.base?.version} onSubmit={handleSubmit} className="fields"
      onInput={event => event.target.setCustomValidity('')}>
      {lastEvent && <ChangeNotice dialog={dialog} />}
      {editing && <label>Title<input name="title" required maxLength={90} defaultValue={item?.title}
        placeholder="What needs attention?" /></label>}
      {(filtering || editing) && <>
        <div className="pair">
          <label>Area<select name="area" defaultValue={values?.area}>
            {filtering && <option value="">All areas</option>}
            {areas.map(area => <option key={area}>{area}</option>)}
          </select></label>
          <label>Priority<select name="priority" defaultValue={values?.priority ?? 'Medium'}>
            {filtering && <option value="">All priorities</option>}
            {priorities.map(level => <option key={level}>{level}</option>)}
          </select></label>
        </div>
        <label>Owner<select name="owner" defaultValue={values?.owner || ''}>
          {filtering && <option value="">Anyone</option>}
          <option value={filtering ? 'Unassigned' : ''}>Unassigned</option>
          {members.map(person => <option key={person}>{person}</option>)}
        </select></label>
      </>}
      {mode === 'new' && <label>Context<textarea name="context" required rows={3} maxLength={1000}
        placeholder="What happened? What have you tried?" /></label>}
      {(editing || mode === 'reopen') && <label>Next step<textarea name="nextStep" required rows={2}
        maxLength={300} defaultValue={mode === 'edit' || lastEvent ? item.nextStep : ''} placeholder="What should the next shift do?" /></label>}
      {mode === 'resolve' && <label>Resolution<textarea name="message" required defaultValue={item.message} rows={3}
        maxLength={1000} placeholder="What fixed the issue?" /></label>}
      {error && <p role="alert">{error}</p>}
      <div className="line actions">
        {filtering && <button type="button" className="text" onClick={() => save(null)}>Reset</button>}
        <button type="button" disabled={busy} onClick={close}>Cancel</button>
        <button className="primary" disabled={busy || blocked}>{busy ? 'Saving…' : submit}</button>
      </div>
    </form>
  </Modal>
}
