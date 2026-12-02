const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const test = require('node:test')

const { launch } = require('./support/browser.cjs')
const staticServer = require('./support/static-server.cjs')

const repoRoot = path.join(__dirname, '..')
const dist = path.join(repoRoot, 'dist')
const firstRiding = JSON.parse(
  fs.readFileSync(path.join(repoRoot, 'elections', 'bc-2026', 'polls.json'), 'utf8'),
)[0].riding

test('built site renders the calculator', { timeout: 120_000 }, async () => {
  assert.ok(fs.existsSync(path.join(dist, 'index.html')), 'run npm run dist first')

  const server = await staticServer.start(dist)
  let browser

  try {
    browser = await launch()
    const page = await browser.newPage()
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))

    await page.setRequestInterception(true)
    page.on('request', (request) => {
      if (request.url().startsWith(server.url)) {
        request.continue()
      } else {
        request.abort()
      }
    })

    // fall back to the first riding instead of prompting for a real location
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'geolocation', {
        value: {
          getCurrentPosition: (success, failure) => failure({ code: 1, message: 'denied' }),
        },
      })
    })

    await page.goto(server.url, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.ridings .riding-selector', { timeout: 30_000 })

    assert.equal(await page.title(), 'VoteWell')
    assert.ok(await page.$('.ridings .reco'), 'recommendation did not render')
    assert.ok(await page.$('.ridings .chart'), 'chart did not render')
    assert.deepEqual(errors, [])

    const located = await browser.newPage()
    const locatedErrors = []
    located.on('pageerror', (err) => locatedErrors.push(err.message))

    await located.setRequestInterception(true)
    located.on('request', (request) => {
      const url = request.url()
      if (url.startsWith(`${server.url}/riding_for/`)) {
        request.respond({ status: 200, contentType: 'text/plain', body: firstRiding })
      } else if (url.startsWith(server.url)) {
        request.continue()
      } else {
        request.abort()
      }
    })

    // exercise the axios lookup path with a location and a mocked API response
    await located.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'geolocation', {
        value: {
          getCurrentPosition: (success) => success({ coords: { latitude: 49.28, longitude: -123.12 } }),
        },
      })
    })

    await located.goto(server.url, { waitUntil: 'domcontentloaded' })
    await located.waitForSelector('.ridings .riding-selector', { timeout: 30_000 })

    assert.ok((await located.$eval('.riding-selector', (el) => el.textContent)).includes(firstRiding))
    assert.ok(await located.$('.ridings .chart'), 'chart did not render after lookup')
    assert.deepEqual(locatedErrors, [])
  } finally {
    await browser?.close()
    await server.close()
  }
})
