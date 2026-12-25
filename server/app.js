import { createHash, timingSafeEqual } from 'node:crypto'
import path from 'node:path'
import express from 'express'
import multer from 'multer'
import { Store, detectType } from './store.js'

const MAX_BYTES = 5 * 1024 * 1024
const sha = (text) => createHash('sha256').update(text).digest()

export function createApp({ dataDir, adminToken, webDir }) {
  const store = new Store(dataDir)
  const app = express()
  app.disable('x-powered-by')
  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
    })
    next()
  })

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: 2 } }).fields([
    { name: 'document', maxCount: 1 },
    { name: 'selfie', maxCount: 1 },
  ])

  const requireAdmin = (req, res, next) => {
    const token = (req.get('authorization') ?? '').replace(/^Bearer /, '')
    if (timingSafeEqual(sha(token), sha(adminToken))) return next()
    res.status(401).json({ error: 'Wrong admin token' })
  }

  app.post('/api/applications', upload, async (req, res) => {
    const document = req.files?.document?.[0]?.buffer
    const selfie = req.files?.selfie?.[0]?.buffer
    if (req.body?.consent !== 'yes') return res.status(400).json({ error: 'Consent is required' })
    if (!document || !selfie) return res.status(400).json({ error: 'A document and a selfie are both required' })
    if (!detectType(document)) return res.status(415).json({ error: 'The document must be a JPG, PNG or PDF' })
    if (!detectType(selfie)?.type.startsWith('image/')) return res.status(415).json({ error: 'The selfie must be a JPG or PNG' })
    const { id, status } = await store.create({ document, selfie })
    res.status(201).json({ id, status })
  })

  // The id is a random UUID, so only the person who applied can look up the status.
  app.get('/api/applications/:id', async (req, res) => {
    const record = await store.get(req.params.id)
    if (!record) return res.status(404).json({ error: 'Application not found' })
    res.json({ id: record.id, status: record.status })
  })

  app.get('/api/admin/applications', requireAdmin, async (_req, res) => {
    res.json(await store.list())
  })

  app.get('/api/admin/applications/:id/:kind', requireAdmin, async (req, res) => {
    const file = await store.file(req.params.id, req.params.kind)
    if (!file) return res.status(404).json({ error: 'File not found' })
    res.set('Cache-Control', 'no-store').type(file.type).send(file.data)
  })

  app.post('/api/admin/applications/:id/:action', requireAdmin, async (req, res) => {
    const status = { approve: 'approved', reject: 'rejected' }[req.params.action]
    if (!status) return res.status(404).json({ error: 'Not found' })
    const record = await store.decide(req.params.id, status)
    if (record === null) return res.status(404).json({ error: 'Application not found' })
    if (record === false) return res.status(409).json({ error: 'This application was already decided' })
    res.json(record)
  })

  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }))
  app.use(express.static(webDir))
  app.get('/{*path}', (_req, res) => res.sendFile(path.join(webDir, 'index.html')))

  app.use((err, _req, res, _next) => {
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ error: 'Each file must be smaller than 5 MB' })
    if (err instanceof multer.MulterError) return res.status(400).json({ error: 'Unexpected upload' })
    if (err.status === 404) return res.status(404).send('Run "npm run build" first to create the web page.')
    console.error(err)
    res.status(500).json({ error: 'Something went wrong' })
  })
  return app
}
