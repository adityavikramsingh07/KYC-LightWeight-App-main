// Keeps each application in its own folder: record.json, the document and the selfie.
// Images are deleted as soon as a reviewer decides, so ID photos are never kept longer than needed.

import { randomUUID } from 'node:crypto'
import { mkdir, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'

const ID = /^[0-9a-f-]{36}$/ // also stops ids such as "../../etc"

const SIGNATURES = [
  { type: 'image/jpeg', ext: 'jpg', bytes: [0xff, 0xd8, 0xff] },
  { type: 'image/png', ext: 'png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { type: 'application/pdf', ext: 'pdf', bytes: [0x25, 0x50, 0x44, 0x46] },
]

/** Look at the first bytes, because a file name or browser type can be faked. */
export function detectType(buffer) {
  return SIGNATURES.find((s) => s.bytes.every((b, i) => buffer[i] === b)) ?? null
}

export class Store {
  constructor(dir) {
    this.dir = dir
  }

  #folder(id) {
    return path.join(this.dir, id)
  }

  async #save(record) {
    const file = path.join(this.#folder(record.id), 'record.json')
    await writeFile(`${file}.tmp`, JSON.stringify(record, null, 2))
    await rename(`${file}.tmp`, file)
    return record
  }

  async create({ document, selfie }) {
    const id = randomUUID()
    await mkdir(this.#folder(id), { recursive: true, mode: 0o700 })
    const files = {}
    for (const [kind, buffer] of Object.entries({ document, selfie })) {
      const { type, ext } = detectType(buffer)
      files[kind] = { name: `${kind}.${ext}`, type }
      await writeFile(path.join(this.#folder(id), files[kind].name), buffer, { mode: 0o600 })
    }
    return this.#save({ id, status: 'pending', createdAt: new Date().toISOString(), files })
  }

  async get(id) {
    if (!ID.test(id)) return null
    try {
      return JSON.parse(await readFile(path.join(this.#folder(id), 'record.json'), 'utf8'))
    } catch (err) {
      if (err.code === 'ENOENT') return null
      throw err
    }
  }

  async list() {
    const names = await readdir(this.dir).catch(() => [])
    const records = (await Promise.all(names.map((n) => this.get(n)))).filter(Boolean)
    return records.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  }

  async file(id, kind) {
    const file = (await this.get(id))?.files?.[kind]
    return file ? { type: file.type, data: await readFile(path.join(this.#folder(id), file.name)) } : null
  }

  /** Returns null if the application does not exist, false if it was already decided. */
  async decide(id, status) {
    const record = await this.get(id)
    if (!record) return null
    if (record.status !== 'pending') return false
    for (const { name } of Object.values(record.files)) await rm(path.join(this.#folder(id), name), { force: true })
    return this.#save({ ...record, status, decidedAt: new Date().toISOString(), files: {} })
  }
}
