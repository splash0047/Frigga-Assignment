import { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { members, areas, priorities } from '../team.js'
import { Modal } from './Parts.jsx'
import { buildBrief } from './desk.js'

const labels = {
  new: ['New handoff', 'Create handoff'],
  edit: ['Edit handoff', 'Save changes'],
  resolve: ['Resolve handoff', 'Mark resolved'],
  reopen: ['Reopen handoff', 'Reopen'],
  filters: ['Filter handoffs', 'Apply filters']
}

export function Editor({ mode, item, filters, save, close, busy, error }) {
  const filtering = mode === 'filters'
  const editing = mode === 'edit' || mode === 'new'
  const [title, submit] = labels[mode]
  const values = filtering ? filters : item
  function handleSubmit(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.target))
    if (!filtering && data.owner === '') data.owner = null
    save(data)
  }
  return <Modal title={title} close={close} busy={busy}>
    <form onSubmit={handleSubmit} className="fields">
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
        maxLength={300} defaultValue={mode === 'edit' ? item.nextStep : ''} placeholder="What should the next shift do?" /></label>}
      {mode === 'resolve' && <label>Resolution<textarea name="message" required rows={3}
        maxLength={1000} placeholder="What fixed the issue?" /></label>}
      {error && <p role="alert">{error}</p>}
      <div className="line actions">
        {filtering && <button type="button" className="text" onClick={() => save(null)}>Reset</button>}
        <button type="button" disabled={busy} onClick={close}>Cancel</button>
        <button className="primary" disabled={busy}>{busy ? 'Saving…' : submit}</button>
      </div>
    </form>
  </Modal>
}

export function Brief({ open, close }) {
  const [status, setStatus] = useState('')
  const text = buildBrief(open)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('Copied')
    } catch {
      setStatus('Select the text above and copy it manually.')
    }
  }
  return <Modal title="Shift brief" close={close}>
    <div className="fields">
      <p>{open.length} open handoffs across the desk, highest priority first.</p>
      {text && <>
        <textarea aria-label="Shift brief" readOnly rows={12} value={text} onFocus={e => e.target.select()} />
        <div className="line apart">
          <span role="status">{status}</span>
          <button className="primary" onClick={copy}>{status === 'Copied' ? <Check /> : <Copy />} Copy brief</button>
        </div>
      </>}
    </div>
  </Modal>
}
