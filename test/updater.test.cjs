const assert = require('node:assert/strict')
const path = require('node:path')
const { spawn } = require('node:child_process')
const test = require('node:test')

const fake338 = require('./support/fake-338.cjs')

const repoRoot = path.join(__dirname, '..')
const updater = path.join(repoRoot, 'elections', 'bc-2026', 'update_polls.coffee')
const coffee = require.resolve('coffeescript/bin/coffee')

const runUpdater = (env) => new Promise((resolve, reject) => {
  const child = spawn(process.execPath, [coffee, updater], {
    cwd: repoRoot,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  let stdout = ''
  let stderr = ''
  const timeout = setTimeout(() => {
    child.kill('SIGKILL')
    reject(new Error(`updater timed out\n${stderr}`))
  }, 120_000)

  child.stdout.on('data', (chunk) => { stdout += chunk })
  child.stderr.on('data', (chunk) => { stderr += chunk })
  child.once('error', (err) => {
    clearTimeout(timeout)
    reject(err)
  })
  child.once('close', (code) => {
    clearTimeout(timeout)
    resolve({ code, stdout, stderr })
  })
})

test('updater scrapes and normalizes a 338-style fixture', { timeout: 180_000 }, async () => {
  const server = await fake338.start()

  try {
    const result = await runUpdater({
      ...process.env,
      DISTRICTS_URL: `${server.url}/districts.htm`,
      LIMIT: '2',
      PUSH: '0',
    })

    assert.equal(result.code, 0, result.stderr)

    const jsonStart = result.stdout.lastIndexOf('\n[')
    assert.notEqual(jsonStart, -1, `no polls JSON in output:\n${result.stdout}`)
    const polls = JSON.parse(result.stdout.slice(jsonStart + 1))

    assert.deepEqual(polls.map((poll) => poll.riding), ['Alpha', 'Beta'])
    assert.equal(polls[0].ndp.proj, 42)
    assert.equal(polls[0].ndp.moe, 3)
    assert.equal(polls[0].incumbent, 'ndp')
    assert.equal(polls[0].ndp.incumbent, true)
    assert.equal(polls[1].bcg.proj, 14)
    assert.equal(polls[1].incumbent, 'bcg')
    assert.equal(polls[1].bcg.incumbent, true)
  } finally {
    await server.close()
  }
})
