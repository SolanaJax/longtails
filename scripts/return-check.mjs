// Run after npm run build. A fresh browser and a loopback-only server. Stub all API
// calls so the sample cannot consume upstream credits or interact with a real wallet.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import { chromium } from 'playwright'
import './data-alias.mjs'

const { LESSON_KEYS } = await import('@/app/lib/school/lessons')

const PORT = 3197
const BASE = `http://127.0.0.1:${ PORT }`
const SAMPLE = `${ BASE }/w/demo`
const GAME = 'longtails:game:demo'
const errors = []

const pageOf = async (browser, width) => {
  const page = await browser.newPage({
    viewport: { width, height: 844 },
    reducedMotion: 'reduce'
  })

  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })

  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.origin !== BASE) return route.abort()
    if (!url.pathname.startsWith('/api/')) return route.continue()
    if (!['/api/mood', '/api/stray'].includes(url.pathname)) errors.push(url.pathname)

    return route.fulfill({ json: {} })
  })

  page.setDefaultTimeout(15_000)

  return page
}

const checkFirstRound = async (browser, width) => {
  const page = await pageOf(browser, width)
  await page.goto(BASE)

  // The start page has two buttons and one example link, all in view without scrolling.
  const example = page.getByRole('link', { name: 'See a live example wallet' })
  await example.waitFor()
  await page.getByRole('button', { name: 'Enter wallet address' }).waitFor()
  await page.getByRole('button', { name: 'Connect wallet' }).waitFor()
  const box = await example.boundingBox()
  assert.ok(box.y + box.height <= page.viewportSize().height)
  assert.equal(await page.getByRole('link', { name: /Play with sample pets/ }).count(), 0)
  await page.goto(SAMPLE)
  await page.getByRole('button', { name: 'Try one question' }).click()
  const quiz = page.getByRole('dialog', { name: / asks$/ })
  const faces = quiz.locator('.school-pick svg[data-expression]')
  await faces.nth(1).waitFor()
  const expressions = await faces.evaluateAll((nodes) => {
    return nodes.map((node) => node.dataset.expression)
  })

  assert.equal(new Set(expressions).size, 2, 'The opening portraits must look different')
  await quiz.getByRole('button').nth(1).click()
  await quiz.getByRole('button', { name: 'Continue' }).click()
  await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key))?.today?.care, GAME)

  // A closing sheet steps back in history a moment later, and a reload during that step is
  // dropped.
  await page.waitForFunction(() => !window.history.state?.backClose)
  await page.reload()
  await page.getByText('Day 1', { exact: true }).first().waitFor()
  assert.equal(await page.getByRole('button', { name: 'Try one question' }).count(), 0)
  await page.close()
  console.log(`First question, care goal and reload passed at ${ width }px`)
}

const checkLiveFallback = async (browser) => {
  const page = await pageOf(browser, 390)
  let requests = 0
  await page.route('**/api/habitat/**', async (route) => {
    requests += 1
    await sleep(900)
    await route.fulfill({ status: 200, body: '' })
  })

  await page.goto(BASE)
  const example = page.getByRole('link', { name: 'See a live example wallet' })
  await example.waitFor()
  assert.equal(requests, 0)
  await example.click()
  await page.getByText('Play with sample pets instead').waitFor()
  await page.getByRole('button', { name: 'Try again' }).waitFor()
  assert.equal(requests, 1)
  await page.getByRole('link', { name: 'Play with sample pets', exact: true }).click()
  await page.getByRole('button', { name: 'Try one question' }).waitFor()
  await page.close()
  console.log('Slow wallet, empty response and sample fallback passed')
}

const checkReturn = async (browser, width, finished = false) => {
  const page = await pageOf(browser, width)
  await page.goto(SAMPLE)
  await page.getByText(/These pets use made-up prices/).waitFor()
  await page.getByRole('button', { name: 'Explore the farm' }).click()
  await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key))?.lastVisit, GAME)
  await page.goto(BASE)

  // Simulate eight days away on the same device without changing server time.
  await page.evaluate(({ key, lessons }) => {
    const game = JSON.parse(localStorage.getItem(key))
    const previous = Date.now() - 8 * 86_400_000
    game.sampleSeenDay = new Date(previous).toISOString().slice(0, 10)
    game.lastVisit.at = previous
    if (game.lastVisit.realAt) game.lastVisit.realAt = previous
    for (const lesson of lessons) {
      const lastDay = game.sampleSeenDay
      game.school.lessons[lesson] = { days: 1, firstDay: lastDay, lastDay, perfect: true }
    }

    localStorage.setItem(key, JSON.stringify(game))
  }, { key: GAME, lessons: finished ? LESSON_KEYS : [] })

  await page.goto(SAMPLE)
  await page.getByRole('heading', { name: 'Welcome back', exact: true }).waitFor()
  const resume = page.getByRole('button', { name: finished ? /^Practice ·/ : /^Learn ·/ })
  await resume.waitFor()
  const dimensions = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth])
  assert.ok(dimensions[0] <= dimensions[1], `Overflow at ${ width }`)
  await resume.click()
  await page.getByRole('dialog', { name: 'Lesson' }).waitFor()
  const game = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), GAME)
  assert.equal(game.sampleDays, 1)
  assert.equal(game.sampleBackDays, 8)
  assert.equal(game.welcome, null)
  await page.reload()
  await page.getByText('Day 2', { exact: true }).first().waitFor()
  assert.equal(await page.getByText('Welcome back', { exact: true }).count(), 0)
  await page.close()
  const activity = finished ? 'practice' : 'lesson'
  console.log(`Sample, resume, return ${ activity } and reload passed at ${ width }px`)
}

const checkStorage = async (browser) => {
  const page = await pageOf(browser, 390)
  await page.addInitScript(() => {
    Storage.prototype.setItem = new Proxy(Storage.prototype.setItem, {
      apply(write, storage, args) {
        if (args[0].startsWith('longtails:game:') && !window.allowSave) {
          throw new DOMException('Full', 'QuotaExceededError')
        }

        return Reflect.apply(write, storage, args)
      }
    })
  })

  await page.goto(`${ BASE }/w/demo`)
  await page.getByRole('button', { name: 'Explore the farm' }).click()
  const retry = page.getByRole('button', { name: 'Try saving again' })
  await retry.waitFor()
  await page.evaluate(() => { window.allowSave = true })
  await retry.click()
  await retry.waitFor({ state: 'detached' })
  assert.ok(await page.evaluate((key) => JSON.parse(localStorage.getItem(key))?.lastVisit, GAME))
  await page.close()
  console.log('Storage failure and retry passed')
}

const checkBlocked = async (browser) => {
  const page = await pageOf(browser, 390)
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Blocked', 'SecurityError')
      }
    })
  })

  await page.goto(SAMPLE)

  // The intro is skipped automatically when storage cannot be read.
  await page.getByText('Day 1', { exact: true }).first().waitFor()
  const retry = page.getByRole('button', { name: 'Try saving again' })
  await retry.click()
  assert.ok(await retry.isVisible())
  await page.close()
  console.log('Blocked storage keeps the sample playable and the warning visible')
}

const checkAddress = async (browser) => {
  const page = await pageOf(browser, 390)
  await page.goto(`${ BASE }/w/invalid`)

  // While the page streams in, the message can be in the document twice for a moment.
  await page.getByText(/does not look like a Solana wallet/).first().waitFor()
  await page.getByRole('link', { name: 'Try another wallet' }).click()
  await page.getByRole('button', { name: 'Enter wallet address' }).waitFor()
  assert.equal(await page.getByRole('link', { name: /Play with sample pets/ }).count(), 0)
  assert.equal(await page.getByRole('button', { name: 'Continue last habitat' }).count(), 0)
  await page.close()
  console.log('Invalid address recovery passed')
}

const server = spawn(process.execPath, [
  'node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(PORT)
], { stdio: 'inherit' })

let browser
try {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    await sleep(150)
    assert.equal(server.exitCode, null, 'Local server stopped')
    if (await fetch(BASE).then((response) => response.ok, () => false)) break
  }
  browser = await chromium.launch()
  await checkFirstRound(browser, 320)
  await checkFirstRound(browser, 1440)
  await checkLiveFallback(browser)
  await checkReturn(browser, 390)
  await checkReturn(browser, 1440)
  await checkReturn(browser, 390, true)
  await checkStorage(browser)
  await checkBlocked(browser)
  await checkAddress(browser)
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  if (server.exitCode === null) {
    const exited = once(server, 'exit')
    server.kill()
    await exited
  }
}
