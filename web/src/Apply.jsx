import { useEffect, useRef, useState } from 'react'
import { text } from './text.js'

const KEY = 'kyc_id'
const saved = {
  get: () => { try { return localStorage.getItem(KEY) } catch { return null } },
  set: (id) => { try { id ? localStorage.setItem(KEY, id) : localStorage.removeItem(KEY) } catch { /* private window */ } },
}

export default function Apply() {
  const [lang, setLang] = useState('en')
  const [id, setId] = useState(saved.get)
  const t = text[lang]

  function change(next) {
    saved.set(next)
    setId(next)
  }

  return (
    <main lang={lang}>
      <header>
        <h1>{t.title}</h1>
        <button className="link" lang={lang === 'en' ? 'hi' : 'en'} onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}>{t.other}</button>
      </header>
      <p className="notice">{t.demo}</p>
      {id ? <Status id={id} t={t} onReset={() => change(null)} /> : <Form t={t} onSent={change} />}
    </main>
  )
}

function Status({ id, t, onReset }) {
  const [status, setStatus] = useState('pending')

  useEffect(() => {
    if (status !== 'pending') return
    let stopped = false
    const check = async () => {
      const res = await fetch(`/api/applications/${id}`).catch(() => null)
      if (stopped || !res) return
      if (res.status === 404) onReset()
      else if (res.ok) setStatus((await res.json()).status)
    }
    check()
    const timer = setInterval(check, 3000)
    return () => { stopped = true; clearInterval(timer) }
  }, [id, status, onReset])

  const [heading, detail] = t.status[status]
  return (
    <section className={`status ${status}`} aria-live="polite">
      <h2>{heading}</h2>
      <p>{detail}</p>
      {status !== 'pending' && <button onClick={onReset}>{t.again}</button>}
    </section>
  )
}

function Form({ t, onSent }) {
  const [document, setDocument] = useState(null)
  const [selfie, setSelfie] = useState(null)
  const [consent, setConsent] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => setError(''), [document, selfie, consent]) // an old error should not stay after a fix

  async function submit(e) {
    e.preventDefault()
    if (!document || !selfie || !consent) return setError(t.needAll)
    const body = new FormData()
    body.append('document', document)
    body.append('selfie', selfie)
    body.append('consent', 'yes')
    setSending(true)
    setError('')
    try {
      const res = await fetch('/api/applications', { method: 'POST', body })
      const data = await res.json()
      if (res.ok) return onSent(data.id)
      setError(data.error)
    } catch {
      setError(t.failed)
    }
    setSending(false)
  }

  return (
    <form onSubmit={submit}>
      <fieldset>
        <legend>{t.document}</legend>
        <input type="file" aria-label={t.document} accept="image/jpeg,image/png,application/pdf" onChange={(e) => setDocument(e.target.files[0] ?? null)} />
        <p className="help">{t.documentHelp}</p>
      </fieldset>
      <fieldset>
        <legend>{t.selfie}</legend>
        <Selfie t={t} photo={selfie} onPhoto={setSelfie} />
      </fieldset>
      <label className="check">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
        <span>{t.consent}</span>
      </label>
      {error && <p role="alert" className="error">{error}</p>}
      <button disabled={sending}>{sending ? t.sending : t.submit}</button>
    </form>
  )
}

function Selfie({ t, photo, onPhoto }) {
  const [stream, setStream] = useState(null)
  const [blocked, setBlocked] = useState(false)
  const [preview, setPreview] = useState('')
  const video = useRef(null)

  useEffect(() => {
    if (stream && video.current) video.current.srcObject = stream
    return () => stream?.getTracks().forEach((track) => track.stop()) // turns the camera light off
  }, [stream])

  useEffect(() => {
    if (!photo) return setPreview('')
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  async function open() {
    onPhoto(null)
    try {
      setStream(await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } }))
    } catch {
      setBlocked(true)
    }
  }

  function take() {
    const canvas = document.createElement('canvas')
    canvas.width = video.current.videoWidth
    canvas.height = video.current.videoHeight
    canvas.getContext('2d').drawImage(video.current, 0, 0)
    canvas.toBlob((blob) => { onPhoto(blob); setStream(null) }, 'image/jpeg', 0.9)
  }

  if (blocked) {
    return (
      <>
        <p className="help">{t.noCamera}</p>
        <input type="file" aria-label={t.choosePhoto} accept="image/jpeg,image/png" onChange={(e) => onPhoto(e.target.files[0] ?? null)} />
        {preview && <img src={preview} alt="" />}
      </>
    )
  }
  if (stream) return <><video ref={video} autoPlay playsInline muted /><button type="button" onClick={take}>{t.take}</button></>
  return <>{preview && <img src={preview} alt="" />}<button type="button" className="plain" onClick={open}>{photo ? t.retake : t.startCamera}</button></>
}
