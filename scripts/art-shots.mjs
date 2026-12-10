// Screenshots of the pet lab for reviewing the art.
// Usage: node scripts/art-shots.mjs [round-name] [base-url]
// Needs the dev server running: npx next dev -p 3102

import { mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

const ROUND = process.argv[2] || 'latest'
const BASE = process.argv[3] || 'http://localhost:3102'
const ROOT = process.env.ART_SHOTS_DIR || join(tmpdir(), 'longtails-art')
const OUT = join(ROOT, ROUND)

const SECTIONS = [
  'playground',
  'brands',
  'species',
  'species-night',
  'items',
  'feeding-levels',
  'feeding-night',
  'feeding-busy',
  'feeding-meals',
  'feeding-foods',
  'matrix',
  'stages',
  'conditions',
  'busy',
  'seeds',
  'sizes',
  'backdrops'
]

const collectConsole = (page, problems) => {
  page.on('console', (message) => {
    const type = message.type()
    if (type === 'error' || type === 'warning') problems.push(`${ type }: ${ message.text() }`)
  })

  page.on('pageerror', (error) => problems.push(`pageerror: ${ error.message }`))
}

const shootSections = async (page, prefix) => {
  for (const id of SECTIONS) {
    const section = page.locator(`[data-shot='${ id }']`)
    await section.screenshot({ path: join(OUT, `${ prefix }-${ id }.png`) })
  }
}

// One shot per species row, so each animal can be checked up close.
const shootSpeciesRows = async (page) => {
  const rows = page.locator(`[data-shot^='species-']:not([data-shot='species-night'])`)
  const ids = await rows.evaluateAll((elements) => elements.map((element) => element.dataset.shot))

  for (const id of ids) {
    await page.locator(`[data-shot='${ id }']`).screenshot({ path: join(OUT, `row-${ id }.png`) })
  }
}

const openLab = async (browser, options, problems) => {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 2,
    ...options
  })

  const page = await context.newPage()

  collectConsole(page, problems)
  await page.goto(`${ BASE }/lab`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(800)

  return { context, page }
}

// Big close-ups from the playground: pick chips by their label, then shoot the preview.
const CLOSE_UPS = [
  { name: 'egg-devastated', chips: ['egg', 'devastated'] },
  { name: 'elder-sulking', chips: ['elder', 'calm', 'sulking'] },
  { name: 'adult-busy', chips: ['sulking', 'adult', 'worried', 'packing', 'news', 'leash', 'nervous'] },
  { name: 'kid-ill-asleep', chips: ['kid', 'sad', 'packing', 'news', 'leash', 'nervous', 'asleep', 'thin'] }
]

const shootCloseUps = async (page) => {
  const playground = page.locator(`[data-shot='playground']`)

  for (const { name, chips } of CLOSE_UPS) {
    for (const chip of chips) {
      await playground.getByRole('button', { name: chip, exact: true }).click()
    }

    await page.waitForTimeout(200)
    await playground.screenshot({ path: join(OUT, `close-${ name }.png`) })
  }
}

// Static poses: reduced motion stops every animation, so this is the still image.
const shootStill = async (browser, problems) => {
  const { context, page } = await openLab(browser, { reducedMotion: 'reduce' }, problems)

  await page.screenshot({ path: join(OUT, 'still-full.png'), fullPage: true })
  await shootSections(page, 'still')
  await shootSpeciesRows(page)
  await shootCloseUps(page)
  await context.close()
}

// The eating animation at a few moments after Replay: food flying in, chomping, the happy beat.
// Every animation in the section is paused and moved to the moment, so the timing is exact.
const MEAL_MOMENTS_MS = [200, 450, 800, 1300, 2300]

const seekMeals = (ms) => {
  const big = document.querySelector(`[data-shot='feeding-meals-big']`)

  big.getAnimations({ subtree: true }).forEach((animation) => {
    animation.pause()
    animation.currentTime = ms
  })
}

const shootMeals = async (page) => {
  const meals = page.locator(`[data-shot='feeding-meals']`)
  const big = page.locator(`[data-shot='feeding-meals-big']`)

  await meals.scrollIntoViewIfNeeded()
  await meals.getByRole('button', { name: 'Replay', exact: true }).click()
  await page.waitForTimeout(100)

  for (const at of MEAL_MOMENTS_MS) {
    await page.evaluate(seekMeals, at)
    await big.screenshot({ path: join(OUT, `motion-meal-${ at }ms.png`) })
  }
}

// Motion: two moments a little apart, to see the animated poses.
const shootMotion = async (browser, problems) => {
  const { context, page } = await openLab(browser, {}, problems)
  const matrix = page.locator(`[data-shot='matrix']`)

  await matrix.screenshot({ path: join(OUT, 'motion-matrix-a.png') })
  await page.waitForTimeout(450)
  await matrix.screenshot({ path: join(OUT, 'motion-matrix-b.png') })

  await shootMeals(page)

  const big = page.locator(`[data-shot='playground'] [role='button']`).first()
  await big.click()
  await page.waitForTimeout(300)
  const playground = page.locator(`[data-shot='playground']`)
  await playground.screenshot({ path: join(OUT, 'motion-petted.png') })
  await context.close()
}

const main = async () => {
  await mkdir(OUT, { recursive: true })

  const problems = []
  const browser = await chromium.launch()

  await shootStill(browser, problems)
  await shootMotion(browser, problems)
  await browser.close()

  console.log(`Saved to ${ OUT }`)
  console.log(problems.length ? problems.join('\n') : 'No console errors or warnings')
}

main()
