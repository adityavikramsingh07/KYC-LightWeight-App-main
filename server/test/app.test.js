import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, before, test } from 'node:test'
import { createApp } from '../app.js'

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3])
const PDF = Buffer.from('%PDF-1.7 test')
const admin = { authorization: 'Bearer test-token' }
let dir, server, url

before(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'kyc-'))
  server = createApp({ dataDir: dir, adminToken: 'test-token', webDir: dir }).listen(0)
  await new Promise((r) => server.once('listening', r))
  url = `http://127.0.0.1:${server.address().port}`
})
after(async () => {
  server.close()
  await rm(dir, { recursive: true })
})

function apply({ document = PNG, selfie = PNG, consent = 'yes' } = {}) {
  const form = new FormData()
  if (document) form.append('document', new Blob([document]), 'doc.png')
  if (selfie) form.append('selfie', new Blob([selfie]), 'me.png')
  form.append('consent', consent)
  return fetch(`${url}/api/applications`, { method: 'POST', body: form })
}
const review = (id, action, headers = admin) =>
  fetch(`${url}/api/admin/applications/${id}/${action}`, { method: 'POST', headers })

test('apply, approve, and the ID photos are deleted', async () => {
  const res = await apply({ document: PDF })
  assert.equal(res.status, 201)
  const { id, status } = await res.json()
  assert.equal(status, 'pending')
  assert.deepEqual((await readdir(path.join(dir, id))).sort(), ['document.pdf', 'record.json', 'selfie.png'])

  assert.equal((await review(id, 'approve')).status, 200)
  assert.deepEqual(await readdir(path.join(dir, id)), ['record.json'])
  const after = await (await fetch(`${url}/api/applications/${id}`)).json()
  assert.deepEqual(after, { id, status: 'approved' })
  assert.equal((await review(id, 'reject')).status, 409)
})

test('nobody can see documents or decide without the admin token', async () => {
  const { id } = await (await apply()).json()
  for (const headers of [{}, { authorization: 'Bearer wrong' }]) {
    assert.equal((await fetch(`${url}/api/admin/applications`, { headers })).status, 401)
    assert.equal((await fetch(`${url}/api/admin/applications/${id}/document`, { headers })).status, 401)
    assert.equal((await review(id, 'approve', headers)).status, 401)
  }
  const file = await fetch(`${url}/api/admin/applications/${id}/document`, { headers: admin })
  assert.equal(file.headers.get('cache-control'), 'no-store')
  assert.deepEqual(Buffer.from(await file.arrayBuffer()), PNG)
})

test('rejects missing files, missing consent, wrong types and large files', async () => {
  assert.equal((await apply({ selfie: null })).status, 400)
  assert.equal((await apply({ consent: 'no' })).status, 400)
  assert.equal((await apply({ document: Buffer.from('<script>alert(1)</script>') })).status, 415)
  assert.equal((await apply({ selfie: PDF })).status, 415)
  assert.equal((await apply({ document: Buffer.concat([PNG, Buffer.alloc(6e6)]) })).status, 413)
})

test('unknown and unsafe ids are not found', async () => {
  for (const id of ['1', '..%2F..%2Fetc', '00000000-0000-0000-0000-000000000000']) {
    assert.equal((await fetch(`${url}/api/applications/${id}`)).status, 404)
  }
})
