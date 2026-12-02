const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')

const contentTypes = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

const start = (root) => new Promise((resolve, reject) => {
  const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost')
    const requested = path.normalize(path.join(root, decodeURIComponent(pathname)))
    const exists = requested.startsWith(root) && fs.existsSync(requested) && fs.statSync(requested).isFile()
    const file = exists ? requested : path.join(root, 'index.html')

    fs.readFile(file, (err, body) => {
      if (err) {
        res.writeHead(500)
        res.end(err.message)
        return
      }

      res.writeHead(200, {
        'cache-control': 'no-store',
        'content-type': contentTypes[path.extname(file)] || 'application/octet-stream',
      })
      res.end(body)
    })
  })

  server.once('error', reject)
  server.listen(0, '127.0.0.1', () => {
    const { port } = server.address()
    resolve({
      url: `http://127.0.0.1:${port}`,
      close: () => new Promise((done) => server.close(done)),
    })
  })
})

module.exports = { start }
