import { useCallback, useEffect, useState } from 'react'

export default function Review() {
  const [token, setToken] = useState('') // kept in memory only, so it is gone after a refresh
  const [items, setItems] = useState(null)
  const [error, setError] = useState('')

  const call = useCallback(
    (path, method = 'GET') => fetch(`/api/admin/applications${path}`, { method, headers: { authorization: `Bearer ${token}` } }),
    [token],
  )

  const load = useCallback(async () => {
    const res = await call('').catch(() => null)
    if (res?.ok) {
      setItems(await res.json())
      setError('')
    } else {
      setError(res?.status === 401 ? 'Wrong admin token.' : 'Cannot reach the server.')
    }
  }, [call])

  async function decide(id, action) {
    const res = await call(`/${id}/${action}`, 'POST').catch(() => null)
    if (!res?.ok) setError('Could not save the decision. Please try again.')
    else await load()
  }

  if (!items) {
    return (
      <main>
        <h1>Review applications</h1>
        <form onSubmit={(e) => { e.preventDefault(); load() }}>
          <label>
            Admin token
            <input type="password" required value={token} onChange={(e) => setToken(e.target.value)} />
          </label>
          <p className="help">The server prints it when it starts, unless you set ADMIN_TOKEN.</p>
          {error && <p role="alert" className="error">{error}</p>}
          <button>Open</button>
        </form>
      </main>
    )
  }

  return (
    <main className="wide">
      <header>
        <h1>Review applications</h1>
        <button className="link" onClick={load}>Refresh</button>
      </header>
      {error && <p role="alert" className="error">{error}</p>}
      {items.length === 0 && <p>No applications yet.</p>}
      {items.map((item) => (
        <article key={item.id}>
          <p><strong className={`tag ${item.status}`}>{item.status}</strong> {new Date(item.createdAt).toLocaleString()}</p>
          {item.status === 'pending' && (
            <>
              <div className="pair">
                <File label="Document" call={call} id={item.id} kind="document" type={item.files.document.type} />
                <File label="Selfie" call={call} id={item.id} kind="selfie" type={item.files.selfie.type} />
              </div>
              <div className="actions">
                <button onClick={() => decide(item.id, 'approve')}>Approve</button>
                <button className="plain" onClick={() => decide(item.id, 'reject')}>Reject</button>
              </div>
            </>
          )}
        </article>
      ))}
    </main>
  )
}

function File({ label, call, id, kind, type }) {
  const [url, setUrl] = useState('')

  useEffect(() => {
    let current = ''
    call(`/${id}/${kind}`)
      .then((res) => res.blob())
      .then((blob) => setUrl((current = URL.createObjectURL(blob))))
      .catch(() => {})
    return () => URL.revokeObjectURL(current)
  }, [call, id, kind])

  return (
    <figure>
      <figcaption>{label}</figcaption>
      {url && (type === 'application/pdf' ? <a href={url} target="_blank" rel="noreferrer">Open PDF</a> : <img src={url} alt={label} />)}
    </figure>
  )
}
