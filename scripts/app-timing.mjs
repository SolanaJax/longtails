// Times a wallet's habitat in a real browser: the loading scene, the first pets, and the end of
// the full check-ups. Saves a screenshot at each stage and lists console problems.
//
//   node scripts/app-timing.mjs <out-dir> [wallet]
//
// Needs the dev server: npx next dev -p 3102. Set BASE to use another address.

import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import { chromium } from 'playwright'

const BASE = process.env.BASE || 'http://localhost:3102'
const WALLET = '86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY'
const [outDir, wallet = WALLET] = process.argv.slice(2)

const FIRST_PETS_MS = 400_000
const ALL_DETAIL_MS = 900_000

if (!outDir) {
  console.error('Usage: node scripts/app-timing.mjs <out-dir> [wallet]')
  process.exit(1)
}

const main = async () => {
  await mkdir(outDir, { recursive: true })

  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const problems = []
  const startedAt = Date.now()
  const seconds = () => ((Date.now() - startedAt) / 1000).toFixed(1)

  page.on('pageerror', (error) => problems.push(error.message))
  page.on('console', (message) => {
    const isProblem = ['error', 'warning'].includes(message.type())
    if (isProblem) problems.push(message.text().slice(0, 300))
  })

  await page.goto(`${ BASE }/w/${ wallet }`)
  await page.locator('[aria-busy=true]').first().waitFor()
  console.log(`loading scene ${ seconds() }s`)

  await page.locator('main li button').first().waitFor({ timeout: FIRST_PETS_MS })
  console.log(`first pets ${ seconds() }s`)
  await page.screenshot({ path: join(outDir, 'timing-first-pets.png') })

  await page.getByText(/^Updated/).first().waitFor({ timeout: ALL_DETAIL_MS })
  console.log(`all check-ups ${ seconds() }s`)
  await page.screenshot({ path: join(outDir, 'timing-done.png'), fullPage: true })

  console.log(problems.length ? problems.join('\n') : 'No problems')
  await browser.close()
}

main()
