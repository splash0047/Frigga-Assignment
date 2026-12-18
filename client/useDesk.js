import { useEffect, useState } from 'react'
import { request } from './api.js'

export function useDesk() {
  const [items, setItems] = useState(null)
  const [busy, setBusy] = useState(true)
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now)

  function load() {
    return request().then(rows => {
      setItems(rows)
      setNow(Date.now())
      return true
    }).catch(err => {
      setError(err.message)
      return false
    }).finally(() => setBusy(false))
  }

  useEffect(() => {
    load()
    const timer = setInterval(() => setNow(Date.now()), 30000)
    return () => clearInterval(timer)
  }, [])

  function refresh() {
    setBusy(true)
    setError('')
    return load()
  }

  function remember(row) {
    setItems(previous => [row, ...previous.filter(other => other.number !== row.number)])
    setNow(Date.now())
  }

  async function write(issue, data) {
    setBusy(true)
    setError('')
    try {
      const saved = issue
        ? await request('/' + issue.number, { ...data, version: issue.version })
        : await request('', data)
      remember(saved)
      return saved
    } catch (err) {
      if (err.current) remember(err.current)
      else if (err.status === 404 || err.status === 409) await load()
      setError(err.message)
      throw err
    } finally {
      setBusy(false)
    }
  }

  return { items: items ?? [], loaded: items !== null, busy, error, setError, now, refresh, write }
}
