// A newer snapshot often knows less than an older one: a quick refresh does not ask for the
// per-token detail, and a detail pass can run out of time or hit the rate limit. This fills
// those gaps from the older snapshot, field by field, with the older source (and so its time).
// Pure.
//
// A gap is only filled when the newer snapshot did not hear from the endpoint the older value
// came from. When that endpoint answered and the field is now empty, the value really went
// away (for example the token lost its pool), so the gap stays and the pet can turn into a
// ghost.
//
// `asset` is never filled: every snapshot works it out from its mint and coin (shownAssetOf),
// so an empty one is the answer, as for SOL itself.

const TOP_FIELDS = [
  'name',
  'symbol',
  'imageUrl',
  'palette',
  'logoPixels',
  'coinId',
  'description',
  'categories',
  'priceUsd',
  'liquidityUsd',
  'marketCapUsd',
  'fdvUsd',
  'topPoolAddress',
  'poolCreatedAt',
  'launchedAt',
  'usualVolume',
  'dailyPrices',
  'gtScore',
  'hasMintAuthority',
  'hasFreezeAuthority',
  'sellPressure',
  'holdersChange7d',
  'liquidityEvents'
]

const NESTED_FIELDS = {
  change: ['m5', 'h1', 'h6', 'h24'],
  volumeUsd: ['h1', 'h24'],
  txns: ['h1', 'h24'],
  holders: ['count', 'top10Percent']
}

const PATHS = [
  ...TOP_FIELDS.map((field) => [field]),
  ...Object.entries(NESTED_FIELDS).flatMap(([field, children]) => {
    return children.map((child) => [field, child])
  })
]

// Worked out from the logo, not read from an endpoint, so it can always be filled.
const DERIVED_KEYS = new Set(['palette', 'logoPixels'])

const isEmpty = (value) => value === null || value === undefined

const valueAt = (snapshot, [field, child]) => {
  return child
    ? snapshot?.[field]?.[child]
    : snapshot?.[field]
}

const setAt = (snapshot, [field, child], value) => {
  if (child) snapshot[field] = { ...snapshot[field], [child]: value }
  else snapshot[field] = value
}

const sourceAt = (snapshot, path) => {
  const sources = snapshot.sources ?? {}

  return sources[path.join('.')] ?? sources[path[0]] ?? null
}

const heardFrom = (snapshot, endpoint) => {
  return Boolean(endpoint) && (snapshot.answered ?? []).includes(endpoint)
}

// A field the newer snapshot answered (it has a source) stays as it is, even when it is empty:
// "the lookup answered and found no pool" must not be undone by an older reading.
const canFill = (newer, older, path) => {
  const key = path.join('.')
  const answered = Boolean(newer.sources?.[key])
  const olderEndpoint = sourceAt(older, path)?.endpoint
  const wentAway = !DERIVED_KEYS.has(key) && heardFrom(newer, olderEndpoint)
  const newerIsEmpty = isEmpty(valueAt(newer, path))
  const olderHasValue = !isEmpty(valueAt(older, path))

  return !answered && !wentAway && newerIsEmpty && olderHasValue
}

const newsOf = (newer, older) => {
  const hasNews = (newer.news ?? []).length > 0
  const olderSource = older.sources?.news ?? null
  const keepsOlder = !hasNews && !heardFrom(newer, olderSource?.endpoint) && Boolean(olderSource)

  return keepsOlder
    ? { news: older.news ?? [], source: olderSource }
    : { news: newer.news ?? [], source: newer.sources?.news ?? null }
}

// Liquidity from the pool list (the pools that look real, added up) beats the token-level
// total a quick refresh brings, which counts fake pools too, for as long as the detail is
// shown. A token the newer market call found no pool for stays at 0.
const isFromPools = (snapshot) => Boolean(snapshot?.liquidityPools)

const keepsPoolLiquidity = (newer, older) => {
  return isFromPools(older) && !isFromPools(newer) && newer.liquidityUsd !== 0
}

const poolLiquidityOf = (newer, older) => {
  if (!keepsPoolLiquidity(newer, older)) return {}

  return {
    liquidityUsd: older.liquidityUsd,
    liquidityPools: older.liquidityPools,
    source: sourceAt(older, ['liquidityUsd'])
  }
}

// A newer "not listed" answer stands on its own: older data must not paper over it. A newer
// snapshot whose market call failed (listed null) keeps what the older one knew.
export const withEarlierData = (newer, older) => {
  if (!older || older.address !== newer.address) return newer
  if (newer.listed === false) return newer

  const merged = {
    ...newer,
    sources: { ...newer.sources },
    listed: newer.listed ?? older.listed ?? null
  }

  for (const path of PATHS) {
    if (!canFill(newer, older, path)) continue

    const key = path.join('.')
    setAt(merged, path, valueAt(older, path))
    merged.sources[key] = sourceAt(older, path)
    merged.sources[path[0]] ??= merged.sources[key]
  }

  const { news, source } = newsOf(newer, older)
  if (source) merged.sources.news = source

  const { source: liquiditySource, ...poolLiquidity } = poolLiquidityOf(newer, older)
  if (liquiditySource) merged.sources.liquidityUsd = liquiditySource

  return {
    ...merged,
    ...poolLiquidity,
    news,
    isStablecoin: Boolean(newer.isStablecoin || older.isStablecoin)
  }
}
