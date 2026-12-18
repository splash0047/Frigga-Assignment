import { useState } from 'react'
import { Check, Copy, Download } from 'lucide-react'
import { Modal, Priority } from './Parts.jsx'
import { buildBrief, byPriority } from './desk.js'

export function Brief({ open, close }) {
  const [status, setStatus] = useState('')
  const [plain, setPlain] = useState(false)
  const text = buildBrief(open)

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setStatus('Copied')
    } catch {
      setPlain(true)
      setStatus('Select and copy the text above.')
    }
  }

  function download() {
    const link = document.createElement('a')
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
    link.href = url
    link.download = 'shift-brief-' + new Date().toISOString().slice(0, 10) + '.txt'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <Modal title="Shift brief" close={close} className="brief">
    {!open.length ? <p className="clearDesk">All caught up. No open handoffs to pass on.</p> : <>
      <div className="line briefSummary">
        <b>{open.length} open</b>
        <span>{open.filter(issue => issue.priority === 'High').length} high priority</span>
        <span>{open.filter(issue => !issue.owner).length} unassigned</span>
      </div>
      {plain
        ? <textarea aria-label="Shift brief" readOnly value={text} onFocus={e => e.target.select()} />
        : <ol tabIndex={0} aria-label="Open handoffs by priority">
          {byPriority(open).map(issue => <li key={issue.number}>
            <div className="line">
              <Priority level={issue.priority} full />
              <span>#{issue.number} · {issue.area}</span>
              <b>{issue.owner || 'Unassigned'}</b>
            </div>
            <strong>{issue.title}</strong>
            <p>{issue.nextStep}</p>
          </li>)}
        </ol>}
      <div className="line actions">
        <button className="text" onClick={() => setPlain(!plain)}>{plain ? 'Preview' : 'Plain text'}</button>
        <button aria-label="Download brief" title="Download text file" onClick={download}><Download /></button>
        <button className="primary" onClick={copy}>{status === 'Copied' ? <Check /> : <Copy />} Copy brief</button>
      </div>
      <span role="status" className={status === 'Copied' ? 'copied' : 'hint'}>{status}</span>
    </>}
  </Modal>
}
