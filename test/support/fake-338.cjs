const http = require('node:http')

const ridings = [
  {
    slug: 'alpha',
    name: 'Alpha',
    badge: 'N',
    parties: [
      { key: 'NDP', values: [10, 42.4], moe: [3, 2.6] },
      { key: 'CPBC', values: [10, 35.2], moe: [3, 3.1] },
      { key: 'BCG', values: [10, 12.0], moe: [2, 1.4] },
    ],
  },
  {
    slug: 'beta',
    name: 'Beta',
    badge: 'G',
    parties: [
      { key: 'CPBC', values: [10, 38.8], moe: [3, 2.2] },
      { key: 'NDP', values: [10, 37.1], moe: [3, 2.8] },
      { key: 'BCG', values: [10, 14.2], moe: [2, 1.6] },
    ],
  },
]

const indexHtml = () => `<!doctype html>
<html>
  <body>
    <ins id="ezoic-pub-ad-1" class="ezoic-ad"></ins>
    <table id="myTable">
      ${ridings.map((riding) => `
        <tr><td><a href="/riding/${riding.slug}.htm" target="_blank">${riding.name}</a></td></tr>
      `).join('')}
    </table>
  </body>
</html>`

const ridingHtml = (riding) => `<!doctype html>
<html>
  <body>
    <div class="projection-header-text"><h1>${riding.name}</h1></div>
    <div class="riding-badge">${riding.badge}</div>
    <script>
      window.districtvote_DATA = ${JSON.stringify({ parties: riding.parties })};
    </script>
  </body>
</html>`

const start = () => new Promise((resolve, reject) => {
  const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost')

    if (pathname === '/districts.htm') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      res.end(indexHtml())
      return
    }

    const match = pathname.match(/^\/riding\/([^/]+)\.htm$/)
    const riding = match && ridings.find((candidate) => candidate.slug === match[1])
    if (riding) {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
      res.end(ridingHtml(riding))
      return
    }

    res.writeHead(404)
    res.end('not found')
  })

  server.once('error', reject)
  server.listen(0, '127.0.0.1', () => {
    const { port } = server.address()
    resolve({
      url: `http://127.0.0.1:${port}`,
      ridings,
      close: () => new Promise((done) => server.close(done)),
    })
  })
})

module.exports = { start }
