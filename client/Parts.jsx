import { useEffect, useRef } from 'react'
import { ChevronDown, ChevronsUp, Equal, UserRound, X } from 'lucide-react'
import { members } from '../team.js'
import { age } from './desk.js'

export function Avatar({ name }) {
  const initials = name?.split(' ').map(word => word[0]).join('')
  return <span className={'avatar person' + members.indexOf(name)} title={name || 'Unassigned'}>
    {initials || <UserRound size={16} />}
  </span>
}

export function Priority({ level, full }) {
  const Icon = { High: ChevronsUp, Medium: Equal, Low: ChevronDown }[level]
  return <span title={level + ' priority'} className={'priority ' + level + (full ? ' badge' : '')}>
    <Icon size={full ? 16 : 19} strokeWidth={2.5} />
    {full ? level : <span className="sr">{level} priority</span>}
  </span>
}

export function Time({ date, now }) {
  return <time dateTime={date} title={new Date(date).toLocaleString()}>{age(date, now)}</time>
}

export function Modal({ title, close, children, busy, className }) {
  const ref = useRef()
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog className={className} ref={ref} aria-labelledby="modalTitle" onCancel={event => {
    event.preventDefault()
    if (!busy) close()
  }}>
    <div className="line apart">
      <h2 id="modalTitle">{title}</h2>
      <button className="icon" aria-label="Close" disabled={busy} onClick={close}><X /></button>
    </div>
    {children}
  </dialog>
}
