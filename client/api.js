export async function request(path = '', data) {
  let response
  try {
    response = await fetch('/api/issues' + path, data && {
      method: path ? 'PATCH' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
  } catch {
    throw new Error('Connection lost. Check the server and try again.')
  }
  const body = await response.json().catch(() => null)
  if (!response.ok || !body) {
    const error = new Error(body?.error || 'Could not load the shift log. Please retry.')
    error.status = response.status
    error.current = body?.current
    throw error
  }
  return body
}
