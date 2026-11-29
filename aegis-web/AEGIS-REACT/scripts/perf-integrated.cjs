const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')

const baseURL = process.env.PERF_BASE_URL || 'http://127.0.0.1:5173'
const mode = process.env.PERF_MODE || 'development'
const output = process.env.PERF_OUTPUT
const requests = []
const errors = []

async function step(page, name, action, ready) {
  const start = Date.now()
  const requestStart = requests.length
  await action()
  await ready.waitFor({ state: 'visible', timeout: 30_000 })
  const visibleMs = Date.now() - start
  await page.waitForTimeout(500)
  return {
    name,
    visibleMs,
    requests: requests.slice(requestStart).map(({ method, path }) => `${method} ${path}`),
    url: page.url(),
  }
}

async function main() {
  const browser = await chromium.launch({ headless: true })
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  page.on('request', (request) => {
    if (!request.url().includes('/api/')) return
    const url = new URL(request.url())
    requests.push({
      method: request.method(),
      path: `${url.pathname}${url.search}`,
    })
  })
  page.on('pageerror', (error) => errors.push(error.message))

  const steps = []
  steps.push(
    await step(
      page,
      'home-first',
      () => page.goto(`${baseURL}/#/`, { waitUntil: 'domcontentloaded' }),
      page.locator('.home-container'),
    ),
  )
  steps.push(
    await step(
      page,
      'marketplace-first',
      async () => {
        await page.goto(`${baseURL}/#/productos`, { waitUntil: 'domcontentloaded' })
      },
      page.locator('.product-card').first(),
    ),
  )
  steps.push(
    await step(
      page,
      'product-detail',
      () => page.locator('.product-card-open').first().click(),
      page.locator('.detail-title'),
    ),
  )
  steps.push(
    await step(
      page,
      'marketplace-return',
      () => page.goBack(),
      page.locator('.product-card').first(),
    ),
  )

  const result = {
    mode,
    baseURL,
    steps,
    uniqueApiRequests: new Set(requests.map(({ method, path }) => `${method} ${path}`)).size,
    totalApiRequests: requests.length,
    errors,
  }
  if (output) fs.writeFileSync(path.resolve(output), JSON.stringify(result, null, 2))
  console.log(JSON.stringify(result, null, 2))
  await browser.close()
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
