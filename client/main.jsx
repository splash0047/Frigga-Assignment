import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CalendarDays, ChevronDown, ClipboardList, Headphones, Plus, RefreshCw, X } from 'lucide-react'
import '@fontsource-variable/dm-sans'
import { members } from '../team.js'
import { request } from './api.js'
import { emptyFilters, matches } from './desk.js'
import { Brief, Editor } from './Forms.jsx'
import { Avatar } from './Parts.jsx'
import { Queue } from './Queue.jsx'
import { Detail } from './Detail.jsx'
import logo from './logo.svg'
import './style.css'

function App() {
  const [items, setItems] = useState([])
  const [actor, setActor] = useState(() => {
    const saved = localStorage.getItem('handoff-member')
    return members.includes(saved) ? saved : members[0]
  })
  const [now, setNow] = useState(Date.now)
  const [busy, setBusy] = useState(true)
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState('')
  const [mode, setMode] = useState('')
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

  async function refresh() {
    setBusy(true)
    setError('')
    try {
      setItems(await request())
      setLoaded(true)
      setNow(Date.now())
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  useEffect(() => {
    refresh()
    const timer = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [])

  function clear() {
    setQuery('')
    setFilters(emptyFilters)
  }

  function show(mode) {
    setError('')
    setMode(mode)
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

    setBusy(true)
    setError('')
    const creating = mode === 'new'
    try {
      const saved = creating
        ? await request('', { actor, ...data })
        : await request('/' + item.number, { actor, version: item.version, action: mode, ...data })
      setItems(prev => [saved, ...prev.filter(row => row.number !== saved.number)])
      if (creating || mode === 'resolve' || mode === 'reopen' ||
        (tab === 'Mine' && saved.owner !== actor) || !matches(saved, query, filters)) {
        clear()
        setTab(saved.status === 'resolved' ? 'Resolved' : 'Open')
      }
      pick(saved.number)
      setNow(Date.now())
      show('')
      return true
    } catch (err) {
      if (err.status === 409 || err.status === 404) {
        setMode('')
        await refresh()
      }
      setError(err.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  return <>
    <header>
      <div className="wrap line apart">
        <div className="line">
          <div className="line brand"><img src={logo} alt="" width="36" />Handoff</div>
          <div className="line desk"><Headphones /> Support desk</div>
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
          <button disabled={!loaded || busy} onClick={() => show('brief')}><ClipboardList /> Shift brief</button>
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
        <Editor {...{ mode, filters, save, busy, error }} item={mode === 'new' ? null : item} close={() => show('')} />}
    </main>
  </>
}

createRoot(document.getElementById('root')).render(<App />)
