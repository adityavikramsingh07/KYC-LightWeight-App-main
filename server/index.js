import { randomBytes } from 'node:crypto'
import path from 'node:path'
import { createApp } from './app.js'

const root = path.resolve(import.meta.dirname, '..')
const port = Number(process.env.PORT ?? 4000)
const adminToken = process.env.ADMIN_TOKEN || randomBytes(12).toString('hex')

createApp({
  adminToken,
  dataDir: process.env.DATA_DIR ?? path.join(root, 'data'),
  webDir: path.join(root, 'dist'),
}).listen(port, () => {
  console.log(`Apply:   http://localhost:${port}`)
  console.log(`Review:  http://localhost:${port}/review`)
  if (!process.env.ADMIN_TOKEN) console.log(`Admin token for this run: ${adminToken}`)
})
