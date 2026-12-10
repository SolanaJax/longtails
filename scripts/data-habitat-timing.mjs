// Times the habitat the way the page loads it, without a browser or the dev server: the first
// visit (every streamed line), then polls like the page sends them, then a reload.
//
//   node --import ./scripts/data-alias.mjs scripts/data-habitat-timing.mjs <wallet> [polls] [gap]
//
// [polls] is how many polls to time (default 1), [gap] the seconds between them (default 60).
// Uses COINGECKO_API_KEY and COINGECKO_API_PLAN from the environment. The caches start empty,
// in a new temp folder, so the first visit is a cold one. TRACE=1 prints every API call.
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

process.env.LONGTAILS_CACHE_DIR = mkdtempSync(path.join(tmpdir(), 'longtails-timing-'))

const [wallet, pollsArg, gapArg] = process.argv.slice(2)
const polls = Number(pollsArg ?? 1)
const gapMs = Number(gapArg ?? 60) * 1000
const startedAt = Date.now()
const calls = []

const USAGE = [
  'node --import ./scripts/data-alias.mjs scripts/data-habitat-timing.mjs',
  '<wallet> [polls] [gap]'
].join(' ')

if (!wallet) {
  console.error(`Usage: ${ USAGE }`)
  process.exit(1)
}

const seconds = (since) => `${ ((Date.now() - since) / 1000).toFixed(1) }s`

const API_HOSTS = ['api.geckoterminal.com', 'api.coingecko.com', 'pro-api.coingecko.com']

const isCoingecko = (url) => API_HOSTS.includes(new URL(url).host)

// Only the path's shape is printed, never the query or a header.
const shapeOf = (url) => new URL(url).pathname.split('/').slice(-3).join('/').slice(0, 48)

const realFetch = globalThis.fetch

globalThis.fetch = async (input, init) => {
  const url = String(input)
  const callStartedAt = Date.now()
  const response = await realFetch(input, init)
  if (!isCoingecko(url)) return response

  const line = `  ${ seconds(startedAt) } ${ response.status } ${ shapeOf(url) }`
  calls.push(line)
  if (process.env.TRACE) console.log(`${ line } (${ Date.now() - callStartedAt }ms)`)

  return response
}

const { readHoldings } = await import('@/app/lib/holdings')
const { buildHabitat } = await import('@/app/lib/habitat/build')

const countBy = (cards, keyOf) => {
  const counts = {}
  cards.forEach((card) => {
    counts[keyOf(card)] = (counts[keyOf(card)] ?? 0) + 1
  })

  return JSON.stringify(counts)
}

const describe = (habitat) => [
  habitat.phase,
  `pets ${ habitat.pets.length }`,
  `ghosts ${ habitat.ghosts.length } of ${ habitat.ghostsTotal }`,
  `detail ${ countBy(habitat.pets, (card) => card.detail) }`,
  `stages ${ countBy(habitat.pets, (card) => card.state.stage) }`,
  `dates ${ countBy(habitat.pets, (card) => card.acquiredAtStatus) }`,
  `unchecked ${ habitat.totals.unchecked }`,
  `${ Math.round(JSON.stringify(habitat).length / 1024) } KB`
].join(', ')

const run = async (label, { lastOnly }) => {
  const runStartedAt = Date.now()
  const callsBefore = calls.length
  const { holdings } = await readHoldings(wallet)
  console.log(`${ label }: ${ holdings.length } holdings after ${ seconds(runStartedAt) }`)

  const onPhase = (habitat) => {
    console.log(`${ label }: ${ seconds(runStartedAt) } ${ describe(habitat) }`)
  }

  await buildHabitat({ wallet, holdings, lastOnly, onPhase })

  const made = calls.slice(callsBefore)
  const limited = made.filter((line) => line.includes(' 429 ')).length
  const done = `done in ${ seconds(runStartedAt) }, ${ made.length } calls, ${ limited } 429s`

  console.log(`${ label }: ${ done }`)
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

await run('first visit', { lastOnly: false })

for (let poll = 1; poll <= polls; poll += 1) {
  await wait(gapMs)
  await run(`poll ${ poll }`, { lastOnly: true })
}

await run('reload', { lastOnly: false })
process.exit(0)
