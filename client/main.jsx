import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CalendarDays, ChevronDown, ClipboardList, Headphones, Plus, RefreshCw, X } from 'lucide-react'
import '@fontsource-variable/dm-sans'
import { members } from '../team.js'
import { useDesk } from './useDesk.js'
import { reviewChanges } from './review.js'
import { emptyFilters, matches } from './desk.js'
import { Editor } from './Forms.jsx'
import { Brief } from './Brief.jsx'
import { Avatar } from './Parts.jsx'
import { Queue } from './Queue.jsx'
import { Detail } from './Detail.jsx'
import logo from './logo.svg'
import './style.css'

function App() {
  const { items, loaded, busy, now, error, setError, refresh, write } = useDesk()
  const [actor, setActor] = useState(() => {
    const saved = localStorage.getItem('handoff-member')
    return members.includes(saved) ? saved : members[0]
  })
  const [dialog, setDialog] = useState(null)
  const mode = dialog?.mode
  const [tab, setTab] = useState('Open')
  const [query, setQuery] = useState('')
  const [filters, setFilters] = useState(emptyFilters)
  const [selected, select] = useState(null)
  const [reading, setReading] = useState(false)
  const [drafts, setDrafts] = useState({})

  const open = items.filter(item => item.status === 'open')
  const tabs = {
    Open: open,
    Mine: open.filter(item => item.owner === actor),
    Resolved: items.filter(item => item.status === 'resolved')
  }
  const visible = tabs[tab].filter(item => matches(item, query, filters))
  const item = visible.find(row => row.number === selected) || visible[0]
  const draftKey = actor + '-' + item?.number

  function clear() {
    setQuery('')
    setFilters(emptyFilters)
  }

  function show(mode) {
    setError('')
    const base = mode === 'new' ? null : item
    setDialog(mode ? { mode, base, values: base } : null)
  }

  async function openBrief() {
    // Do not hand over stale information if the desk cannot be reached.
    if (await refresh()) setDialog({ mode: 'brief' })
  }

  function pick(number) {
    select(number)
    setReading(true)
    if (window.matchMedia('(max-width: 800px)').matches) window.scrollTo(0, 0)
  }

  // A note or owner change comes from the detail pane. Other actions use the dialog.
  async function save(data) {
    if (mode === 'filters') {
      setFilters(data || emptyFilters)
      show('')
      return
    }

    const issue = dialog ? dialog.base : item
    try {
      const saved = await write(issue, issue ? { actor, action: mode, ...data } : { actor, ...data })
      if (!issue || mode === 'resolve' || mode === 'reopen' ||
        (tab === 'Mine' && saved.owner !== actor) || !matches(saved, query, filters)) {
        clear()
        setTab(saved.status === 'resolved' ? 'Resolved' : 'Open')
      }
      pick(saved.number)
      show('')
      return true
    } catch (err) {
      if (dialog && err.current) {
        setError('')
        setDialog(reviewChanges(mode, issue, data, err.current))
      } else if (err.status === 404) {
        setDialog(null)
      }
      return false
    }
  }

  return <>
    <header>
      <div className="wrap line apart">
        <div className="line">
          <div className="line brand"><img src={logo} alt="" width="36" />Handoff</div>
          <div className="line desk"><Headphones /> {import.meta.env.VITE_DEMO === 'true' ? 'Personal demo · 24h' : 'Support desk'}</div>
        </div>
        <div className="line account">
          <button className="icon" aria-label="Refresh handoffs" title="Refresh handoffs" disabled={busy} onClick={refresh}>
            <RefreshCw className={busy ? 'spin' : ''} />
          </button>
          <div className="line picker">
            <Avatar name={actor} /><span>{actor}</span><ChevronDown size={16} />
            <select aria-label="Switch teammate" disabled={busy} value={actor} onChange={e => {
              localStorage.setItem('handoff-member', e.target.value)
              setActor(e.target.value)
              setReading(false)
            }}>
              {members.map(member => <option key={member}>{member}</option>)}
            </select>
          </div>
        </div>
      </div>
    </header>
    <main className="wrap">
      <div className="hero line apart">
        <div>
          <h1>Shift log</h1>
          <div className="line date"><CalendarDays />{new Date(now).toLocaleDateString('en-GB', {
            weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
          })}</div>
        </div>
        <div className="line commands">
          <button disabled={!loaded || busy} onClick={openBrief}><ClipboardList /> Shift brief</button>
          <button className="primary" disabled={!loaded || busy} onClick={() => show('new')}><Plus /> New handoff</button>
        </div>
      </div>
      {error && !mode && <div role="alert" className="line apart">{error}
        <button onClick={refresh} disabled={busy}>Refresh</button>
        <button className="icon" onClick={() => setError('')} aria-label="Dismiss"><X /></button>
      </div>}
      {!loaded ? <div className="empty">{busy ? 'Loading handoffs…' : <button onClick={refresh}>Retry connection</button>}</div>
        : <div className={'board' + (reading && item ? ' reading' : '')}>
          <Queue {...{ tabs, tab, query, visible, pick, now, busy, clear }} selected={item}
            changeTab={key => { setTab(key); clear(); select(null) }} search={setQuery}
            filterCount={Object.values(filters).filter(Boolean).length} filter={() => show('filters')} />
          {item ? <Detail {...{ item, busy, now }} edit={show} update={save}
            back={() => setReading(false)} draft={drafts[draftKey] || ''}
            setDraft={value => setDrafts(prev => ({ ...prev, [draftKey]: value }))} />
            : <div className="panel empty blank"><ClipboardList size={32} />Select a handoff to see details</div>}
        </div>}
      {mode === 'brief' ? <Brief open={open} close={() => show('')} /> : mode &&
        <Editor {...{ dialog, filters, save, busy, error }} close={() => show('')} />}
    </main>
  </>
}

createRoot(document.getElementById('root')).render(<App />)
