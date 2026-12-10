// Hand-run live check of the data layer against the real APIs.
//
//   node --import ./scripts/data-alias.mjs scripts/data-live-check.mjs <wallet> [pets]
//
// Times quick mode for the first 20 holdings, then full mode for [pets] (0 skips it).
// Uses COINGECKO_API_KEY and COINGECKO_API_PLAN from the environment. With no key it runs
// on the keyless GeckoTerminal API, which is slow on purpose (about 27 calls a minute).
import { getHoldings } from '@/app/lib/holdings'
import {
  getPriceChart,
  getTokenSnapshots,
  planOf,
  resetClient
} from '@/app/lib/coingecko'
import { historyOf, recordSnapshots } from '@/app/lib/history'

const [wallet, petsArg] = process.argv.slice(2)
const pets = Number(petsArg ?? 6)

const USAGE = 'node --import ./scripts/data-alias.mjs scripts/data-live-check.mjs <wallet> [pets]'

if (!wallet) {
  console.error(`Usage: ${ USAGE }`)
  process.exit(1)
}

const isMissing = (value) => value === null || value === undefined

const usd = (value) => {
  if (isMissing(value)) return 'null'

  return `$${ value.toLocaleString('en-US', { maximumFractionDigits: 2 }) }`
}

const pct = (value) => {
  if (isMissing(value)) return 'null'

  return `${ value.toFixed(2) }%`
}

const day = (ms) => {
  return ms
    ? new Date(ms).toISOString().slice(0, 10)
    : 'null'
}

const timed = async (label, task) => {
  const started = Date.now()
  const result = await task()
  const seconds = ((Date.now() - started) / 1000).toFixed(1)

  console.log(`${ label } took ${ seconds }s`)

  return result
}

const hasValue = (holding) => (holding.valueUsd ?? 0) > 0

const printHoldings = (holdings) => {
  const valued = holdings.filter(hasValue)
  const empty = holdings.filter((holding) => holding.amount === 0)

  const counts = [
    `${ holdings.length } holdings`,
    `${ valued.length } with value`,
    `${ empty.length } empty`
  ]

  console.log(`\n${ counts.join(', ') }`)

  for (const holding of holdings.slice(0, pets + 4)) {
    console.log([
      holding.address.padEnd(44),
      String(holding.amount).padStart(18),
      usd(holding.valueUsd).padStart(14),
      `acquired ${ day(holding.acquiredAt) }`,
      holding.tokenProgram ?? 'native'
    ].join('  '))
  }
}

const sellText = (sell) => {
  if (!sell) return 'null'

  return [
    `sells ${ usd(sell.sellVolumeUsd) } / buys ${ usd(sell.buyVolumeUsd) }`,
    `in ${ sell.windowMinutes }m,`,
    `top ${ sell.topSellersCount } = ${ pct(sell.topSellersShare * 100) }`
  ].join(' ')
}

const printSnapshot = (snapshot) => {
  const { change, volumeUsd, holders } = snapshot

  const lines = [
    `${ snapshot.symbol ?? '?' } (${ snapshot.name ?? '?' }) ${ snapshot.address }`,
    `price ${ snapshot.priceUsd }`,
    `change m5 ${ pct(change.m5) } h1 ${ pct(change.h1) } h6 ${ pct(change.h6) }`
      + ` h24 ${ pct(change.h24) }`,
    `volume h1 ${ usd(volumeUsd.h1) } h24 ${ usd(volumeUsd.h24) }`,
    `liquidity ${ usd(snapshot.liquidityUsd) } mcap ${ usd(snapshot.marketCapUsd) }`
      + ` fdv ${ usd(snapshot.fdvUsd) }`,
    `txns h24 ${ JSON.stringify(snapshot.txns.h24) }`,
    `gtScore ${ snapshot.gtScore?.toFixed(1) ?? 'null' } holders ${ holders.count }`
      + ` top10 ${ pct(holders.top10Percent) }`,
    `mint ${ snapshot.hasMintAuthority } freeze ${ snapshot.hasFreezeAuthority }`
      + ` stable ${ snapshot.isStablecoin }`,
    `pool ${ snapshot.topPoolAddress } coinId ${ snapshot.coinId }`,
    `palette ${ JSON.stringify(snapshot.palette) }`,
    `sell pressure ${ sellText(snapshot.sellPressure) }`,
    `holders 7d ${ pct(snapshot.holdersChange7d) } news ${ snapshot.news.length }`,
    `sources ${ Object.keys(snapshot.sources).join(', ') }`
  ]

  console.log(`\n${ lines.join('\n  ') }`)
}

const QUICK_PETS = 20

const printQuick = (snapshots) => {
  const withPrice = snapshots.filter((snapshot) => snapshot.priceUsd !== null)
  const knownToHaveNoPool = (snapshot) => {
    return snapshot.topPoolAddress === null && Boolean(snapshot.sources.topPoolAddress)
  }

  const noPool = snapshots.filter(knownToHaveNoPool)

  console.log(`  ${ snapshots.length } snapshots, ${ withPrice.length } with a price,`
    + ` ${ noPool.length } known to have no pool`)
}

const main = async () => {
  console.log(`Plan: ${ planOf() }`)

  const holdings = await timed('getHoldings without acquiredAt', () => {
    return getHoldings(wallet, { withAcquiredAt: false })
  })

  printHoldings(holdings)

  const quickAddresses = holdings.slice(0, QUICK_PETS).map((holding) => holding.address)
  const quick = await timed(`quick snapshots for ${ quickAddresses.length } tokens`, () => {
    return getTokenSnapshots(quickAddresses, { detail: false })
  })

  printQuick(quick)

  resetClient()
  const cold = await timed('quick snapshots again with empty caches', () => {
    return getTokenSnapshots(quickAddresses, { detail: false })
  })

  printQuick(cold)
  if (pets === 0) return

  const living = holdings.filter(hasValue).slice(0, pets)
  const snapshots = await timed('full snapshots', () => {
    return getTokenSnapshots(living.map((holding) => holding.address))
  })

  snapshots.forEach(printSnapshot)

  const withPool = snapshots.find((snapshot) => snapshot.topPoolAddress)
  if (withPool) {
    const chart = await getPriceChart(withPool.topPoolAddress, '24h')
    console.log(`\nChart for ${ withPool.symbol }: ${ chart.length } points,`
      + ` first ${ JSON.stringify(chart[0]) }, last ${ JSON.stringify(chart.at(-1)) }`)
  }

  await recordSnapshots(snapshots)
  const history = await historyOf(snapshots[0]?.address)
  console.log(`History for ${ snapshots[0]?.symbol }: ${ history.length } point(s)`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
