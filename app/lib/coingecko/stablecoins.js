export const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'

// USD stablecoins on Solana. Matched by mint, or by Coingecko coin id for bridged copies.
const STABLE_MINTS = new Set([
  USDC,
  'Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB',
  '2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo',
  'USDSwr9ApdHk5bvJKMjzff41FfuX8bSxdKcR81vTwcA',
  'DEkqHyPN7GMRJ5cArtQFAWefqbZb33Hyf6s5iCwjEonT',
  '2u1tszSeqZ3qBWF3uNGPFc8TzMk2tdiwknnRMWGWjGWH',
  'USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB'
])

const STABLE_COIN_IDS = new Set([
  'usd-coin',
  'tether',
  'paypal-usd',
  'usds',
  'ethena-usde',
  'global-dollar',
  'usd1-wlfi',
  'first-digital-usd',
  'dai'
])

export const isStablecoin = (address, coinId) => {
  return STABLE_MINTS.has(address) || STABLE_COIN_IDS.has(coinId)
}
