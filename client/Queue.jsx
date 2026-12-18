import { Inbox, Search, SlidersHorizontal, X } from 'lucide-react'
import { Avatar, Priority, Time } from './Parts.jsx'

export function Queue({ tabs, tab, changeTab, query, search, filterCount, filter, clear,
  visible, selected, pick, now, busy }) {
  return <section className="panel queue" aria-label="Handoff list">
    <div className="tabs">
      {Object.entries(tabs).map(([key, items]) =>
        <button key={key} disabled={busy} aria-pressed={tab === key} onClick={() => changeTab(key)}>
          {key}<span>{items.length}</span>
        </button>)}
    </div>
    <div className="line toolbar">
      <div className="search">
        <Search />
        <input aria-label="Search handoffs" value={query} placeholder="Search handoffs…" disabled={busy}
          onChange={event => search(event.target.value)} />
        {query && <button className="icon" aria-label="Clear search" onClick={() => search('')}><X /></button>}
      </div>
      <button onClick={filter} disabled={busy} className={filterCount ? 'filtered' : ''}>
        <SlidersHorizontal /> Filters {filterCount || ''}
      </button>
    </div>
    <div className="rows">
      {visible.map(item => <button className="row" key={item.number} disabled={busy}
        aria-pressed={selected?.number === item.number} onClick={() => pick(item.number)}>
        <Priority level={item.priority} />
        <span className="summary" title={item.title}>
          <strong>{item.title}</strong>
          <span className="meta"><span className="id">#{item.number}</span><i />{item.area}<i />
            <Time now={now} date={item.updatedAt} />
          </span>
        </span>
        <Avatar name={item.owner} />
      </button>)}
      {!visible.length && <div className="empty">
        <Inbox size={28} />
        {query || filterCount ? <><strong>No matching handoffs</strong><button onClick={clear}>Clear search and filters</button></>
          : <strong>{tab === 'Mine' ? 'No open handoffs assigned to you' : 'No ' + tab.toLowerCase() + ' handoffs'}</strong>}
      </div>}
    </div>
  </section>
}
