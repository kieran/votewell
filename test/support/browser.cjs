const puppeteer = require('puppeteer')

const launch = () => {
  const args = ['--window-size=1440,900']
  if (process.env.PUPPETEER_NO_SANDBOX) {
    args.push('--no-sandbox', '--disable-setuid-sandbox')
  }

  return puppeteer.launch({ headless: true, args })
}

module.exports = { launch }
