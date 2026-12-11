import BUNDLE from '@/app/lib/coingecko/rwa-tokens.json' with { type: 'json' }
import { orNull } from '@/app/lib/coingecko/client'
import { ENDPOINTS, requestOf } from '@/app/lib/coingecko/config'
import {
  fetchRwaAsset,
  fetchRwaIssuer,
  fetchRwaIssuers,
  fetchRwaList
} from '@/app/lib/coingecko/endpoints'

// Tokenized stocks, funds and commodities on Solana, from Coingecko's real world asset (RWA)
// data: which tokens they are, what each one tracks and who issues it. A token's name cannot
// say this, anyone can pick a name.
//
// Two sources. The bundled list (rwa-tokens.json, built by scripts/rwa-bundle.mjs from
// /rwas/list and /rwas/{id}) knows the real asset behind each token, and is there from the
// first call, with no key and offline. The live issuer lists (/rwas/issuers/list and
// /rwas/issuers/{id}) are read again once a day and add tokens made since the bundle was
// built. Those have an issuer but no real asset yet.

const PLATFORM = 'solana'
const REFRESH_MS = 86_400_000
const RETRY_MS = 600_000

const BUNDLE_SOURCE = { endpoint: ENDPOINTS.rwaAsset, fetchedAt: Date.parse(BUNDLE.fetchedAt) }

const state = { live: new Map(), nextAt: 0, loading: false }

const mintOf = (token) => token?.platforms?.[PLATFORM] ?? null

const upperOrNull = (text) => (text ? String(text).toUpperCase() : null)

const assetTokensOf = (asset) => {
  return (asset?.tokens ?? []).filter(mintOf).map((token) => [mintOf(token), {
    issuer: token.issuer_details?.name ?? null,
    name: asset.name ?? null,
    symbol: upperOrNull(asset.symbol),
    type: asset.asset_type ?? null
  }])
}

/**
 * The bundled list's tokens from /rwas/{id}?tokens=true answers: mint to { issuer, name,
 * symbol, type }, where name, symbol and type ('stock', 'etf' or 'commodity') are the real
 * asset's.
 * @param {object[]} assets
 */
export const rwaBundleOf = (assets) => Object.fromEntries(assets.flatMap(assetTokensOf))

const issuerTokensOf = ({ body, endpoint, fetchedAt }) => {
  const source = { endpoint, fetchedAt }

  return (body?.tokens ?? []).filter(mintOf).map((token) => [mintOf(token), {
    issuer: body.name ?? null,
    name: null,
    symbol: null,
    type: null,
    source
  }])
}

/**
 * The live list's tokens from /rwas/issuers/{id} answers ({ body, endpoint, fetchedAt }): a Map
 * of mint to { issuer, name: null, symbol: null, type: null, source }.
 * @param {object[]} answers
 */
export const rwaLiveOf = (answers) => new Map(answers.flatMap(issuerTokensOf))

/**
 * What a token tracks, as { issuer, name, symbol, type, source }, or null for a token that is
 * not a tokenized asset Coingecko knows. `name`, `symbol` and `type` are null for a token only
 * the live issuer lists know.
 * @param {string} address The mint
 */
export const rwaOf = (address) => {
  const bundled = BUNDLE.tokens[address]
  if (bundled) return { ...bundled, source: BUNDLE_SOURCE }

  return state.live.get(address) ?? null
}

// The keyless plan cannot ask for these, and then the bundled list stands alone.
const canAsk = () => Boolean(requestOf(ENDPOINTS.rwaIssuers))

const loadLive = async () => {
  const { body: issuers } = await fetchRwaIssuers()
  const answers = await Promise.all(issuers.map(({ id }) => orNull(fetchRwaIssuer(id))))

  return rwaLiveOf(answers.filter(Boolean))
}

const refresh = async () => {
  state.loading = true

  try {
    state.live = await loadLive()
    state.nextAt = Date.now() + REFRESH_MS
  } catch {
    state.nextAt = Date.now() + RETRY_MS
  } finally {
    state.loading = false
  }
}

/**
 * Reads the live issuer lists again when a day has passed, without making anyone wait: the
 * answer is there for the next look. Called by the routes that build pets.
 */
export const refreshRwaTokens = () => {
  if (state.loading || Date.now() < state.nextAt || !canAsk()) return

  refresh()
}

/**
 * Builds the bundled list from the live API: every real asset with its tokens. One call per
 * asset, so about 2,000 calls. For scripts/rwa-bundle.mjs.
 */
export const loadRwaBundle = async () => {
  const { body: list } = await fetchRwaList()
  const answers = await Promise.all(list.map(({ id }) => orNull(fetchRwaAsset(id))))
  const assets = answers.filter(Boolean).map((answer) => answer.body)

  return {
    fetchedAt: new Date().toISOString(),
    assets: list.length,
    answered: assets.length,
    tokens: rwaBundleOf(assets)
  }
}

// For tests.
export const resetRwaTokens = () => {
  state.live = new Map()
  state.nextAt = 0
  state.loading = false
}
