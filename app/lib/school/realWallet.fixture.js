import { DAY } from '@/app/lib/format'
import { cardOf } from '@/app/lib/habitat/cards'
import { FIXTURE_NOW, makeHolding, makeSnapshot } from '@/app/lib/pet/fixtures'

// A wallet like a real one a tester played: SOL, USDC, a few listed coins with full data, many
// tiny-price coins that did not move and barely trade, a bag big next to its pools, a copycat
// and ghosts. Built with the real engine (cardOf), so the pets are what the app makes. For the
// school's tests: what share of a lesson a wallet like this can ask about its own coins.
// Liquidity counts both sides of the pools, twice the token-level totals it was first written
// with, so every coin keeps its verdicts under the doubled lines (thresholds.js).

const TINY_POOL = {
  sellPressure: null,
  gtScore: 22,
  holders: { count: 140, top10Percent: 88 },
  marketCapUsd: null,
  fdvUsd: null,
  launchedAt: FIXTURE_NOW - 200 * DAY,
  poolCreatedAt: FIXTURE_NOW - 200 * DAY
}

const quietTxns = (trades) => ({
  h1: { buys: 0, sells: 0, buyers: 0, sellers: 0 },
  h24: { buys: Math.ceil(trades / 2), sells: Math.floor(trades / 2), buyers: 1, sellers: 1 }
})

const ghostOf = (index) => ({
  snapshot: makeSnapshot({
    address: `Gh0st${ index }Mint111111111111111111111111111111111`.slice(0, 44),
    name: `Gone ${ index }`,
    symbol: `GONE${ index }`,
    priceUsd: 0.00000004,
    change: { m5: 0, h1: 0, h6: 0, h24: 0 },
    volumeUsd: { h1: 0, h24: 0 },
    txns: quietTxns(0),
    liquidityUsd: 80 + index * 60,
    ...TINY_POOL
  }),
  holding: { amount: 1_000_000, valueUsd: 0.04, heldFor: 300 * DAY }
})

const tinyOf = ({ index, price, move, volume, trades, pools, held }) => ({
  snapshot: makeSnapshot({
    address: `T1ny${ index }Mint1111111111111111111111111111111111`.slice(0, 44),
    name: `Tiny ${ index }`,
    symbol: `TINY${ index }`,
    priceUsd: price,
    change: { m5: 0, h1: 0, h6: move, h24: move },
    volumeUsd: { h1: 0, h24: volume },
    txns: quietTxns(trades),
    liquidityUsd: pools,
    hasMintAuthority: index % 2 === 0,
    ...TINY_POOL
  }),
  holding: { amount: held, valueUsd: held * price, heldFor: 120 * DAY }
})

const INPUTS = [
  {
    snapshot: makeSnapshot({
      address: 'So11111111111111111111111111111111111111112',
      name: 'Wrapped SOL',
      symbol: 'SOL',
      coinId: 'solana',
      priceUsd: 135.2,
      change: { m5: 0.1, h1: 0.3, h6: -0.9, h24: -1.8 },
      volumeUsd: { h1: 40_000_000, h24: 1_900_000_000 },
      liquidityUsd: 420_000_000,
      marketCapUsd: 73_000_000_000,
      fdvUsd: 81_000_000_000,
      holders: { count: 4_000_000, top10Percent: 22 }
    }),
    holding: { amount: 3.2, valueUsd: 3.2 * 135.2, heldFor: 400 * DAY }
  },
  {
    snapshot: makeSnapshot({
      address: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      name: 'USD Coin',
      symbol: 'USDC',
      coinId: 'usd-coin',
      isStablecoin: true,
      priceUsd: 1,
      change: { m5: 0, h1: 0, h6: 0, h24: 0.01 },
      volumeUsd: { h1: 20_000_000, h24: 900_000_000 },
      liquidityUsd: 600_000_000,
      marketCapUsd: 60_000_000_000,
      fdvUsd: 60_000_000_000,
      hasMintAuthority: true,
      hasFreezeAuthority: true
    }),
    holding: { amount: 52, valueUsd: 52, heldFor: 400 * DAY }
  },
  {
    snapshot: makeSnapshot({
      address: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
      name: 'Jupiter',
      symbol: 'JUP',
      coinId: 'jupiter-exchange-solana',
      priceUsd: 0.5214,
      change: { m5: 0, h1: -0.4, h6: -2, h24: -4.2 },
      volumeUsd: { h1: 900_000, h24: 38_000_000 },
      liquidityUsd: 18_200_000,
      marketCapUsd: 1_600_000_000,
      fdvUsd: 5_200_000_000,
      holders: { count: 900_000, top10Percent: 46 }
    }),
    holding: { amount: 400, valueUsd: 400 * 0.5214, heldFor: 250 * DAY }
  },
  {
    snapshot: makeSnapshot({
      address: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
      name: 'Bonk',
      symbol: 'BONK',
      coinId: 'bonk',
      priceUsd: 0.00001824,
      change: { m5: 0, h1: 0.2, h6: 1.4, h24: 3.1 },
      volumeUsd: { h1: 500_000, h24: 21_000_000 },
      liquidityUsd: 24_800_000,
      marketCapUsd: 1_400_000_000,
      fdvUsd: 1_600_000_000,
      holders: { count: 950_000, top10Percent: 34 }
    }),
    holding: { amount: 5_200_000, valueUsd: 5_200_000 * 0.00001824, heldFor: 500 * DAY }
  },
  {
    snapshot: makeSnapshot({
      address: 'Gr1ftMint1111111111111111111111111111111111',
      name: 'Grift',
      symbol: 'GRIFT',
      priceUsd: 0.0042,
      change: { m5: 0, h1: -1, h6: -6, h24: -12 },
      volumeUsd: { h1: 300, h24: 5_400 },
      txns: quietTxns(90),
      liquidityUsd: 12_000,
      marketCapUsd: 420_000,
      fdvUsd: 420_000,
      gtScore: 41,
      holders: { count: 900, top10Percent: 63 },
      sellPressure: null
    }),
    holding: { amount: 430_000, valueUsd: 430_000 * 0.0042, heldFor: 60 * DAY }
  },
  tinyOf({ index: 1, price: 6.577e-10, move: 0, volume: 0, trades: 0, pools: 1_800, held: 4e10 }),
  tinyOf({ index: 2, price: 3.1e-9, move: 0.2, volume: 12, trades: 2, pools: 2_600, held: 6e9 }),
  tinyOf({ index: 3, price: 8.4e-8, move: 0, volume: 0, trades: 0, pools: 4_200, held: 2e8 }),
  tinyOf({ index: 4, price: 2.2e-6, move: -0.3, volume: 40, trades: 3, pools: 7_600, held: 4e6 }),
  tinyOf({ index: 5, price: 9.8e-6, move: 0.1, volume: 25, trades: 1, pools: 5_200, held: 1e6 }),
  {
    snapshot: makeSnapshot({
      address: 'CopyUsdcMint11111111111111111111111111111111',
      name: 'USD Coin',
      symbol: 'USDC',
      priceUsd: 1,
      change: { m5: 0, h1: 0, h6: 0, h24: 0 },
      volumeUsd: { h1: 0, h24: 3 },
      txns: quietTxns(1),
      liquidityUsd: 360,
      ...TINY_POOL
    }),
    holding: { amount: 5_000, valueUsd: 5_000, heldFor: 30 * DAY }
  },
  ...[1, 2, 3, 4, 5, 6].map(ghostOf)
]

const cardFrom = ({ snapshot, holding }) => cardOf({
  snapshot,
  holding: makeHolding({ address: snapshot.address, ...holding }),
  history: [],
  now: FIXTURE_NOW,
  detail: 'full'
})

export const REAL_WALLET_CARDS = INPUTS.map(cardFrom)

// What the school gets in the app: the live pets and the ghosts, never the pen (the coins that
// likely can't be sold), which the habitat lists apart.
export const REAL_WALLET_PETS = REAL_WALLET_CARDS
  .filter((card) => card.cantSell === null)
  .map((card) => card.state)

export const REAL_WALLET_DAY = '2026-12-04'
