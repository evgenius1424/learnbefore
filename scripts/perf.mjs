import { spawn } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { chromium } from 'playwright-core'

const args = process.argv.slice(2)
const option = (name) =>
  args
    .find((arg) => arg.startsWith(`--${name}=`))
    ?.split('=')
    .slice(1)
    .join('=')
const slow = args.includes('--slow')
const bookPath = option('book')
const port = 4317

const server = spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort'], { stdio: 'ignore' })
await waitFor(`http://localhost:${port}`)
const browser = await chromium.launch({ channel: 'chrome' })
const results = {}
try {
  const page = await (await browser.newContext()).newPage()
  const cdp = await page.context().newCDPSession(page)
  if (slow) {
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: (10 * 1024 * 1024) / 8,
      uploadThroughput: (2 * 1024 * 1024) / 8,
    })
  }
  await page.addInitScript(() => {
    window.__longTasks = 0
    new PerformanceObserver((list) => list.getEntries().forEach((entry) => (window.__longTasks += entry.duration))).observe({
      type: 'longtask',
      buffered: true,
    })
  })

  await page.goto(`http://localhost:${port}`)
  await page.waitForSelector('body.ready')
  results.coldLoad = await page.evaluate(() => ({
    firstContentfulPaint: Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0),
    shown: Math.round(performance.now()),
    javascriptKB: Math.round(
      performance
        .getEntriesByType('resource')
        .filter((r) => r.name.endsWith('.js'))
        .reduce((sum, r) => sum + r.encodedBodySize, 0) / 1024,
    ),
  }))
  await page.waitForTimeout(3000)
  results.backgroundKB = await page.evaluate(() => Math.round(performance.getEntriesByType('resource').reduce((sum, r) => sum + r.encodedBodySize, 0) / 1024))

  await page.click('nav .primary')
  const book = bookPath ? { name: bookPath.split('/').pop(), buffer: readFileSync(bookPath) } : syntheticBook()
  const start = Date.now()
  await page.setInputFiles('input[type=file]', { name: book.name, mimeType: 'application/octet-stream', buffer: book.buffer })
  await page.waitForSelector('.cover-large', { timeout: 120_000 })
  await frame(page)
  results.addBook = {
    toBookPage: Date.now() - start,
    chips: await page.locator('.chip').count(),
    longTasksMs: Math.round(await page.evaluate(() => window.__longTasks)),
  }

  const tap = []
  for (let i = 0; i < 5; i++) {
    const before = await page.evaluate(() => window.__longTasks)
    const frameMs = await page.evaluate(() => {
      const chip = document.querySelectorAll('.chip')[3]
      const t = performance.now()
      chip.click()
      return new Promise((resolve) => requestAnimationFrame(() => setTimeout(() => resolve(Math.round(performance.now() - t)), 0)))
    })
    await page.waitForTimeout(700)
    tap.push({ frameMs, longTaskMs: Math.round((await page.evaluate(() => window.__longTasks)) - before) })
  }
  results.tapKnown = tap

  results.navigation = {}
  for (const [name, selector] of [
    ['library', '.logo'],
    ['book', '.book:not(.add)'],
    ['words', 'text=Your words'],
    ['library again', '.logo'],
  ]) {
    const t = Date.now()
    await page.click(selector)
    await frame(page)
    results.navigation[name] = Date.now() - t
  }

  const t = Date.now()
  await page.reload()
  await page.waitForSelector('body.ready')
  results.reloadWithBook = Date.now() - t
  await page.evaluate(() => navigator.serviceWorker?.ready)
  await page.reload()
  await page.waitForSelector('body.ready')
  const warm = Date.now()
  await page.reload()
  await page.waitForSelector('body.ready')
  results.repeatVisit = Date.now() - warm
  await page.context().setOffline(true)
  const offline = Date.now()
  await page.reload()
  await page.waitForSelector('body.ready', { timeout: 5000 }).catch(() => {})
  results.offline = { works: (await page.locator('.book:not(.add)').count()) > 0, ms: Date.now() - offline }
  await page.context().setOffline(false)

  const many = Number(option('many') ?? 0)
  if (many) {
    for (let i = 0; i < many; i++) {
      await page.click('nav .primary')
      await page.setInputFiles('input[type=file]', { name: `Copy ${i}.txt`, mimeType: 'text/plain', buffer: syntheticBook().buffer })
      await page.waitForSelector('.cover-large', { timeout: 120_000 })
    }
    const t = Date.now()
    await page.reload()
    await page.waitForSelector('body.ready')
    results.manyBooks = { books: await page.locator('.book:not(.add)').count(), reload: Date.now() - t }
    const w = Date.now()
    await page.click('text=Your words')
    await page.waitForSelector('.words-head')
    await frame(page)
    results.manyBooks.wordsPage = Date.now() - w
  }
  const storage = await page.evaluate(() =>
    Object.fromEntries(Object.keys(localStorage).map((key) => [key, Math.round(localStorage.getItem(key).length / 1024) + 'KB'])),
  )
  results.localStorage = storage
} finally {
  await browser.close()
  server.kill()
}
console.log(JSON.stringify(results, null, 2))

function syntheticBook() {
  const dir = new URL('../parity/excerpts/', import.meta.url).pathname
  const text = readdirSync(dir)
    .sort()
    .map((file, i) => `CHAPTER ${i + 1}\n\n${readFileSync(dir + file, 'utf8')}`)
    .join('\n\n')
  return { name: 'Twenty Chapters.txt', buffer: Buffer.from(text) }
}

function frame(page) {
  return page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0))))
}

async function waitFor(url) {
  for (let i = 0; i < 100; i++) {
    try {
      await fetch(url)
      return
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 100))
    }
  }
}
