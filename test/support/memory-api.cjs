const fs = require('node:fs')
const net = require('node:net')
const os = require('node:os')
const path = require('node:path')
const { spawn } = require('node:child_process')

const repoRoot = path.join(__dirname, '..', '..')

const freePort = () => new Promise((resolve, reject) => {
  const server = net.createServer()
  server.once('error', reject)
  server.listen(0, '127.0.0.1', () => {
    const { port } = server.address()
    server.close(() => resolve(port))
  })
})

const waitFor = async (url, timeout = 15_000) => {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url)
      if (response.ok) return response
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error(`timed out waiting for ${url}`)
}

const start = async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'votewell-api-'))
  const port = await freePort()
  let output = ''

  fs.cpSync(path.join(repoRoot, 'server'), path.join(root, 'server'), { recursive: true })
  fs.symlinkSync(path.join(repoRoot, 'node_modules'), path.join(root, 'node_modules'), 'dir')
  fs.symlinkSync(path.join(repoRoot, 'elections', 'ca-2021'), path.join(root, 'election'), 'dir')

  const env = {
    ...process.env,
    NODE_ENV: 'test',
    ELECTION: 'ca',
    PORT: String(port),
  }
  delete env.MONGO_URL

  const child = spawn(process.execPath, [path.join(root, 'server', 'index.js')], {
    cwd: root,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  })

  child.stdout.on('data', (chunk) => { output += chunk })
  child.stderr.on('data', (chunk) => { output += chunk })

  const url = `http://127.0.0.1:${port}`
  try {
    await waitFor(`${url}/ping`)
  } catch (err) {
    child.kill('SIGTERM')
    fs.rmSync(root, { recursive: true, force: true })
    throw new Error(`${err.message}\n${output}`)
  }

  return {
    url,
    close: async () => {
      if (child.exitCode === null) {
        const exited = new Promise((resolve) => child.once('exit', resolve))
        child.kill('SIGTERM')
        const timer = setTimeout(() => child.kill('SIGKILL'), 2000)
        await exited
        clearTimeout(timer)
      }
      fs.rmSync(root, { recursive: true, force: true })
    },
  }
}

module.exports = { start }
