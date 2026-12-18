import { ArrowLeft, ArrowUp, ArrowRight, CheckCircle2, ChevronDown, Pencil, RotateCcw } from 'lucide-react'
import { members } from '../team.js'
import { Avatar, Priority, Time } from './Parts.jsx'

export function Detail({ item, now, edit, update, busy, back, draft, setDraft }) {
  const open = item.status === 'open'
  const [start] = item.history
  async function post(event) {
    event.preventDefault()
    if (draft.trim() && await update({ action: 'note', message: draft })) setDraft('')
  }
  return <article className="panel detail" aria-label="Handoff details">
    <button className="text back" onClick={back}><ArrowLeft /> All handoffs</button>
    <div className="line apart">
      <div className="line tags">
        <span className="id">#{item.number}</span>
        <Priority level={item.priority} full />
        <span className="area">{item.area}</span>
      </div>
      {open && <button className="icon" aria-label="Edit handoff" title="Edit handoff" disabled={busy}
        onClick={() => edit('edit')}><Pencil /></button>}
    </div>
    <h2>{item.title}</h2>
    <div className="line owner">
      Owner
      <div className="line picker">
        <Avatar name={item.owner} />{item.owner || 'Unassigned'}
        {open && <><ChevronDown size={15} />
          <select aria-label="Change owner" disabled={busy} value={item.owner || ''}
            onChange={e => update({ action: 'assign', owner: e.target.value || null })}>
            <option value="">Unassigned</option>
            {members.map(person => <option key={person}>{person}</option>)}
          </select></>}
      </div>
    </div>
    <p className="context">{start.message}</p>
    <div className={'next' + (open ? '' : ' fixed')}>
      <strong className="line">{open ? <ArrowRight /> : <CheckCircle2 />}{open ? 'Next step' : 'Resolution'}</strong>
      <p>{open ? item.nextStep : item.history.at(-1).message}</p>
    </div>
    <h3>Activity <span>{item.history.length}</span></h3>
    <div className="timeline">
      {item.history.toReversed().map((event, index) =>
        <div className="event" key={item.version - index}>
          <Avatar name={event.actor} />
          <div>
            <div className="line eventTitle">
              <strong>{event.actor}</strong>
              {event.action && <span>{event.action === 'created' ? 'opened this handoff' : event.action}</span>}
              <Time date={event.date} now={now} />
            </div>
            {event !== start && event.message && <p>{event.message}</p>}
          </div>
        </div>)}
    </div>
    <div className="bottom">
      {open && <form className="note" onSubmit={post}>
        <textarea aria-label="Add a note" placeholder="Add a note…" rows={1} maxLength={1000}
          disabled={busy} value={draft} onChange={e => setDraft(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              e.target.form.requestSubmit()
            }
          }} />
        <button aria-label="Post note" className="primary icon" disabled={busy || !draft.trim()}><ArrowUp /></button>
      </form>}
      <button disabled={busy} className="resolve" onClick={() => edit(open ? 'resolve' : 'reopen')}>
        {open ? <><CheckCircle2 /> Mark resolved</> : <><RotateCcw /> Reopen handoff</>}
      </button>
    </div>
  </article>
}
