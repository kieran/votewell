const assert = require('node:assert/strict')
const test = require('node:test')

const memoryApi = require('./support/memory-api.cjs')

test('api serves ping and riding lookups', { timeout: 60_000 }, async () => {
  const api = await memoryApi.start()

  try {
    const ping = await fetch(`${api.url}/ping`)
    assert.equal(ping.status, 200)
    assert.equal(await ping.text(), 'pong')

    const riding = await fetch(`${api.url}/49.28,-123.12`)
    assert.equal(riding.status, 200)
    assert.equal(await riding.text(), 'Vancouver Centre')

    const missing = await fetch(`${api.url}/0,0`)
    assert.equal(missing.status, 404)
  } finally {
    await api.close()
  }
})
