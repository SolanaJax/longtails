// Screenshots of the app's screens at phone and desktop size, light and dark, plus a list of
// console errors, hydration warnings and failed requests.
//
//   node scripts/app-shots.mjs <out-dir> <path> [<path> ...]
//
// A path can carry steps after a '|': 'wait=<ms>', 'click=<selector>', 'waitfor=<selector>',
// 'scroll=<px>' (scrolls the open sheet, or the page), 'press=<key>', 'fill=<selector>::<text>',
// 'full' (whole page).
// Needs the dev server: npx next dev -p 3102. Set BASE to use another address.
//
// Env: VIEWPORTS=phone,desktop,landscape,zoom,popup (zoom is a 1440 screen at 200%, popup is
// the pop-out window), SCHEMES=light,dark,
// REDUCED=1 for the reduced-motion preference, INIT=<file> for a script that runs before the
// page loads (for example a fake wallet).

import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'

const BASE = process.env.BASE || 'http://localhost:3102'
const [outDir, ...targets] = process.argv.slice(2)

const ALL_VIEWPORTS = [
  { name: 'phone', width: 390, height: 844, scale: 2, touch: true },
  { name: 'desktop', width: 1440, height: 900, scale: 1, touch: false },
  { name: 'landscape', width: 844, height: 390, scale: 2, touch: true },
  { name: 'zoom', width: 720, height: 450, scale: 2, touch: false },
  { name: 'popup', width: 280, height: 360, scale: 2, touch: false }
]

const VIEWPORT_NAMES = (process.env.VIEWPORTS || 'phone,desktop').split(',')
const VIEWPORTS = ALL_VIEWPORTS.filter((viewport) => VIEWPORT_NAMES.includes(viewport.name))
const REDUCED = process.env.REDUCED === '1'
const INIT = process.env.INIT

const SCHEMES = (process.env.SCHEMES || 'light,dark').split(',')

if (!outDir || targets.length === 0) {
  console.error('Usage: node scripts/app-shots.mjs <out-dir> <path> [<path> ...]')
  process.exit(1)
}

const nameOf = (path) => path.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'home'

const parseTarget = (target) => {
  const [path, ...steps] = target.split('|')

  return { path, steps }
}

const watch = (page, problems) => {
  page.on('console', (message) => {
    const type = message.type()
    if (type === 'error' || type === 'warning') problems.push(`${ type }: ${ message.text() }`)
  })

  page.on('pageerror', (error) => problems.push(`pageerror: ${ error.message }`))

  // Aborted requests are the page's own fetches cancelled on unmount or when the shot ends.
  page.on('requestfailed', (request) => {
    const reason = request.failure()?.errorText
    if (reason === 'net::ERR_ABORTED') return

    problems.push(`requestfailed: ${ request.url() } ${ reason }`)
  })

  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`http ${ response.status() }: ${ response.url() }`)
  })
}

const fillField = (page, value) => {
  const [selector, text] = value.split('::')

  return page.locator(selector).first().fill(text)
}

const scrollBy = (page, value) => page.evaluate((pixels) => {
  const sheet = document.querySelector('[role=dialog] .overflow-y-auto')
  const box = sheet ?? document.scrollingElement
  box.scrollTop = pixels
}, Number(value))

// One handler per step kind: `kind=value` in a target, like `click=main button`.
const STEP_ACTIONS = new Map([
  ['wait', (page, value) => page.waitForTimeout(Number(value))],
  ['click', (page, value) => page.locator(value).first().click()],
  ['waitfor', (page, value) => page.locator(value).first().waitFor({ timeout: 300_000 })],
  ['press', (page, value) => page.keyboard.press(value)],
  ['fill', fillField],
  ['scroll', scrollBy]
])

const runStep = async (page, step) => {
  const cut = step.indexOf('=')
  const action = STEP_ACTIONS.get(step.slice(0, cut))

  await action?.(page, step.slice(cut + 1))
}

const isAction = (step) => step !== 'full'

const shoot = async (browser, { path, steps }, viewport, scheme, problems) => {
  const context = await browser.newContext({
    viewport: { width: viewport.width, height: viewport.height },
    colorScheme: scheme,
    deviceScaleFactor: viewport.scale,
    hasTouch: viewport.touch,
    isMobile: viewport.touch,
    reducedMotion: REDUCED ? 'reduce' : 'no-preference'
  })

  if (INIT) await context.addInitScript({ content: await readFile(INIT, 'utf8') })

  const page = await context.newPage()
  const found = []
  watch(page, found)

  await page.goto(`${ BASE }${ path }`, { waitUntil: 'networkidle', timeout: 300_000 })
    .catch((error) => found.push(`goto: ${ error.message }`))

  const actions = steps.filter(isAction)
  for (const step of actions) await runStep(page, step)

  await page.waitForTimeout(600)

  const name = nameOf(path + steps.join('-'))
  const file = join(outDir, `${ name }-${ viewport.name }-${ scheme }.png`)
  await page.screenshot({ path: file, fullPage: steps.includes('full') })

  problems.push(...found.map((line) => `${ path } ${ viewport.name } ${ scheme }: ${ line }`))
  await context.close()

  return file
}

const main = async () => {
  await mkdir(outDir, { recursive: true })

  const browser = await chromium.launch()
  const problems = []
  const files = []

  for (const target of targets.map(parseTarget)) {
    for (const viewport of VIEWPORTS) {
      for (const scheme of SCHEMES) {
        files.push(await shoot(browser, target, viewport, scheme, problems))
      }
    }
  }

  await browser.close()
  await writeFile(join(outDir, 'problems.txt'), problems.join('\n'))

  console.log(files.join('\n'))
  const summary = problems.length
    ? `\n${ problems.length } problems:\n${ problems.join('\n') }`
    : '\nNo problems'

  console.log(summary)
}

main()
