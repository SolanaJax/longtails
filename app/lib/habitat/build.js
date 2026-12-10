import {
  ENDPOINTS,
  getTokenSnapshots,
  limitsOf,
  planOf,
  withinMs
} from '@/app/lib/coingecko'
import { historyOf, recordSnapshots } from '@/app/lib/history'
import {
  ACQUIRED,
  MAX_LIVING_PETS,
  acquiredAtIfKnown,
  acquiredAtOf,
  bowlUsdOf,
  fillValues,
  readHoldings
} from '@/app/lib/holdings'
import { MINT_ACCOUNT_SOURCE } from '@/app/lib/holdings/mint'
import { isDead } from '@/app/lib/pet/engine'
import { DETAIL, byValue, cardOf, isLivingCard } from '@/app/lib/habitat/cards'
import { isCantSell } from '@/app/lib/habitat/copycats'
import {
  DETAIL_LEVEL,
  detailOf,
  marketAgeOf,
  marketOf,
  rememberDetail,
  rememberMarket
} from '@/app/lib/habitat/memory'
import { withEarlierData } from '@/app/lib/habitat/merge'
import { cachedLogoPixelsOf, cachedPaletteOf } from '@/app/lib/palette'
import { POPULAR_AUTHORITIES_AT, POPULAR_COINS } from '@/app/lib/popular'
import {
  DETAIL_CHUNKS,
  heldOnly,
  isBurnCandidate,
  pickForDetail,
  scanOrder,
  wavesOf
} from '@/app/lib/habitat/passes'
import { habitatOf, tokenViewOf } from '@/app/lib/habitat/summary'

// Builds habitats and single token pets from live data. Server only.
//
// A habitat works from what the server already knows (memory.js) and only asks for the rest:
// tokens it never priced are priced in waves of one batched call each, the pets on screen get
// fresh market data, and full detail is fetched for pets that have none or whose detail is
// old. A first visit to a wallet does all of that and streams a line after each step. A poll
// does the same work, which then is only a call or two, and sends one line at the end.

// Per plan: how many tokens a first visit prices before any detail (scanLimit) and how many of
// a wallet are priced at all (walletLimit), the rest a few waves per poll. The first visit's
// waves all go out at once: the counts a line shows are then the wallet's, not the part seen so
// far (a pro wallet of 832 tokens said 344 small tokens and 10 unlisted for half a minute, then
// 534 and 59). How long detail passes wait, and how much old data a poll refreshes on top of the
// pets on screen.
const RULES = {
  public: {
    scanLimit: 150,
    walletLimit: 600,
    newWavesPerPoll: 1,
    detailTimeoutMs: 15_000,
    pollTimeoutMs: 5_000,
    staleDetailPerPoll: 4,
    staleWavesPerPoll: 1
  },
  demo: {
    scanLimit: 450,
    walletLimit: 1_500,
    newWavesPerPoll: 2,
    detailTimeoutMs: 25_000,
    pollTimeoutMs: 8_000,
    staleDetailPerPoll: 20,
    staleWavesPerPoll: 2
  },
  pro: {
    scanLimit: 1_500,
    walletLimit: 3_000,
    newWavesPerPoll: 3,
    detailTimeoutMs: 25_000,
    pollTimeoutMs: 8_000,
    staleDetailPerPoll: 20,
    staleWavesPerPoll: 3
  }
}

// Prices of tokens that are not on screen are looked at again after this long, a wave or two
// per poll. Detail older than DETAIL_MAX_AGE_MS is fetched again, a few pets per poll, and
// detail older than DETAIL_DROP_MS is too old to show.
const MARKET_MAX_AGE_MS = 30 * 60_000
const DETAIL_MAX_AGE_MS = 10 * 60_000
const DETAIL_DROP_MS = 60 * 60_000

// The last line waits this long at most for purchase dates. They come from the Solana RPC,
// so they run alongside the Coingecko calls from the first wave on. A 429 there holds the RPC
// for about 10 s, which a longer wait rarely outlasts: a date still loading says so on its
// card, and the page's catch-up poll brings it.
const ACQUIRED_WAIT_MS = 3_000

// Purchase dates are looked up for a few more than the pets shown, so a pet that moves into
// the top 20 between two lines already has its lookup running. Only for coins that can be
// sold: the others never get a pet place, and spam often has the biggest listed value.
const ACQUIRED_LOOKUPS = MAX_LIVING_PETS + 5

const PHASE = {
  quick: 'quick',
  partial: 'partial',
  full: 'full'
}

const usableDetail = (address, now) => {
  const entry = detailOf(address)
  const tooOld = entry && now - entry.at > DETAIL_DROP_MS
  if (!entry || tooOld) return null

  return entry
}

const LEVEL_TO_DETAIL = {
  [DETAIL_LEVEL.full]: DETAIL.full,
  [DETAIL_LEVEL.partial]: DETAIL.partial
}

// A logo often finishes downloading after the pass that asked for it. Its palette and pixel
// picture are in the cache by the next line, so the pet gets its colours and logo then, not
// after the next market call.
const withCachedPalette = (snapshot) => {
  const palette = snapshot.palette ?? cachedPaletteOf(snapshot.imageUrl)
  const logoPixels = snapshot.logoPixels ?? cachedLogoPixelsOf(snapshot.imageUrl)
  if (palette === snapshot.palette && logoPixels === snapshot.logoPixels) return snapshot

  const source = snapshot.sources?.imageUrl ?? null

  const sources = source
    ? {
      ...snapshot.sources,
      ...(palette && { palette: source }),
      ...(logoPixels && { logoPixels: source })
    }
    : snapshot.sources

  return { ...snapshot, palette, logoPixels: logoPixels ?? null, sources }
}

// The freshest market data for a token, with the gaps filled from its last detail pass.
const knownOf = (address, now) => {
  const market = marketOf(address)
  const detail = usableDetail(address, now)
  if (!market && !detail) return null

  const snapshot = market && detail
    ? withEarlierData(market, detail.snapshot)
    : market ?? detail.snapshot

  return {
    snapshot: withCachedPalette(snapshot),
    detail: detail ? LEVEL_TO_DETAIL[detail.level] : DETAIL.quick
  }
}

const valued = (holding, snapshot) => fillValues([holding], [snapshot])[0]

// What we already know a holding is worth, for the order it is priced in. 0 means we looked
// and it is worth nothing that counts; null means we never looked.
const estimateOf = (holding) => {
  const market = marketOf(holding.address)
  if (!market) return holding.valueUsd ?? null
  if (isDead(market)) return 0

  return valued(holding, market).valueUsd ?? 0
}

// Purchase dates for one build. Each lookup starts once and lands in `dates` when it is done.
// A date found before is there at once. `start` says whether it changed what the cards show.
// `knownDates` (mint to Unix ms) is given instead of the lookups for a list of pretend bags
// (popular.js): nothing is looked up then, and a mint not in it has no date.
const createDates = (wallet, knownDates = null) => {
  const dates = new Map()
  const running = new Map()

  const start = (holding) => {
    if (!wallet || running.has(holding.address) || dates.has(holding.address)) return false

    if (knownDates) {
      dates.set(holding.address, knownDates.get(holding.address) ?? null)

      return true
    }

    const known = acquiredAtIfKnown(wallet, holding)
    if (known !== undefined) {
      dates.set(holding.address, known)

      return true
    }

    const lookup = acquiredAtOf(wallet, holding)
      .catch(() => null)
      .then((value) => dates.set(holding.address, value))

    running.set(holding.address, lookup)

    return true
  }

  const statusOf = (address) => {
    if (dates.has(address)) {
      return dates.get(address) === null
        ? ACQUIRED.unknown
        : ACQUIRED.known
    }

    return running.has(address)
      ? ACQUIRED.loading
      : ACQUIRED.unknown
  }

  const withDate = (holding) => ({
    ...holding,
    acquiredAt: dates.get(holding.address) ?? null,
    acquiredAtStatus: statusOf(holding.address)
  })

  const settle = (ms) => withinMs(Promise.all(running.values()), ms)

  return { start, withDate, settle }
}

// Coingecko answered and does not know the token. It is neither a pet nor a ghost: it only
// shows as a count.
const isUnlistedRow = (row) => row.snapshot.listed === false

const isListedRow = (row) => !isUnlistedRow(row)

const isShownIn = (pets) => {
  const shown = new Set(pets)

  return (snapshot) => shown.has(snapshot.address)
}

const hasKnown = (row) => Boolean(row.known)

const addressOfCard = (card) => card.state.address

const mintOf = (entry) => entry.mint

const isFailedIn = (build) => (holding) => build.failed.has(holding.address)

const rowsOf = (tracked, now) => tracked
  .map((holding) => ({ holding, known: knownOf(holding.address, now) }))
  .filter(hasKnown)
  .map(({ holding, known }) => ({
    holding: valued(holding, known.snapshot),
    snapshot: known.snapshot,
    detail: known.detail
  }))

const cardsOf = ({ rows, histories, dates, now }) => rows.map((row, index) => cardOf({
  snapshot: row.snapshot,
  holding: dates.withDate(row.holding),
  history: histories[index],
  now,
  detail: row.detail
}))

const isDateWanted = (card) => isLivingCard(card) && !isCantSell(card.state)

// Starts the date lookups for the most valuable coins that can be sold, in the order the
// habitat gives out pet places. True when a card would now show something new.
const startDates = (dates, rows, cards) => {
  const holdings = new Map(rows.map((row) => [row.holding.address, row.holding]))

  const started = cards
    .filter(isDateWanted)
    .sort(byValue)
    .slice(0, ACQUIRED_LOOKUPS)
    .map((card) => dates.start(holdings.get(card.state.address)))

  return started.some(Boolean)
}

// The habitat as it stands, from memory only. Also starts purchase date lookups for the top
// living pets and records the shown pets in the history. Whether a coin can be sold is on its
// card, so the cards are made again when that started a lookup.
const lookAt = async (build, phase) => {
  const { wallet, plan, held, tracked, dates, bowlUsd } = build
  const now = Date.now()
  const checked = rowsOf(tracked, now)
  const rows = checked.filter(isListedRow)
  const noData = tracked.filter(isFailedIn(build)).filter(isUnknown)

  const histories = await Promise.all(rows.map((row) => historyOf(row.holding.address)))
  const first = cardsOf({ rows, histories, dates, now })
  const changed = startDates(dates, rows, first)
  const cards = changed ? cardsOf({ rows, histories, dates, now }) : first

  const habitat = habitatOf({
    wallet,
    plan,
    phase,
    cards,
    maxPets: MAX_LIVING_PETS,
    unchecked: held.length - checked.length - noData.length,
    unlisted: checked.length - rows.length,
    neverChecked: held.length - tracked.length,
    noData,
    bowlUsd,
    slimGhosts: true,
    now
  })

  // The coins still being checked get their detail too: it is what lets them be shown.
  const places = new Set([...habitat.pets.map(addressOfCard), ...habitat.checking.map(mintOf)])
  const isPlace = (card) => places.has(addressOfCard(card))

  build.pets = cards.filter(isPlace).sort(byValue).map(addressOfCard)

  const shownSnapshots = rows
    .map((row) => row.snapshot)
    .filter(isShownIn(build.pets))

  await recordSnapshots(shownSnapshots)

  return habitat
}

const isOpen = (build) => !build.signal?.aborted

const emit = async (build, phase) => {
  const habitat = await lookAt(build, phase)
  if (!build.lastOnly && isOpen(build)) await build.onPhase(habitat)
}

const rememberAll = (snapshots) => {
  const now = Date.now()
  snapshots.forEach((snapshot) => rememberMarket(snapshot, now))
}

const isUnknown = (holding) => !marketOf(holding.address)

// Tokens we never looked at, then tokens whose price is old, oldest first. A first visit
// looks at up to scanLimit tokens; a poll at a few waves of each, so a tab left open checks
// the whole wallet, up to the plan's walletLimit.
const toScanOf = (build) => {
  const { tracked, lastOnly, rules, waveSize } = build
  const now = Date.now()
  const ageOf = (holding) => marketAgeOf(holding.address, now)
  const isKnown = (holding) => !isUnknown(holding)
  const isPastMaxAge = (holding) => ageOf(holding) > MARKET_MAX_AGE_MS
  const isOld = (holding) => isKnown(holding) && isPastMaxAge(holding)
  const oldestFirst = (a, b) => ageOf(b) - ageOf(a)

  const old = tracked.filter(isOld).sort(oldestFirst)

  const newLimit = lastOnly
    ? rules.newWavesPerPoll * waveSize
    : rules.scanLimit

  const unknown = tracked.filter(isUnknown).slice(0, newLimit)
  const oldLimit = lastOnly
    ? rules.staleWavesPerPoll * waveSize
    : rules.scanLimit - unknown.length

  return [...unknown, ...old.slice(0, Math.max(0, oldLimit))]
}

// One batched call per wave: no token price call and no logo downloads, since most of these
// tokens are never shown.
const SCAN_OPTIONS = {
  detail: false,
  prices: false,
  logos: false
}

const addressOf = (holding) => holding.address

const scanWave = async (wave) => {
  rememberAll(await getTokenSnapshots(wave.map(addressOf), SCAN_OPTIONS))
}

const scanAll = (holdings, waveSize) => Promise.all(wavesOf(holdings, waveSize).map(scanWave))

// Every wave goes out at once, the most valuable first, and the client's queue spaces them by
// the plan's rate limit: 16 waves one after another took 6 s. A line goes out when the first
// wave is back and another when all are. A wave that got no answer, even after the client's own
// retries on a 429, is asked once more; what still has none this load is `build.failed`, shown
// as "no data right now" instead of leaving the wallet without a word.
const scan = async (build) => {
  const toScan = toScanOf(build)
  const [first, ...rest] = wavesOf(toScan, build.waveSize)
  if (!first || !isOpen(build)) return

  const firstDone = scanWave(first)
  const restDone = Promise.all(rest.map(scanWave))

  await firstDone
  await emit(build, PHASE.quick)
  await restDone

  await scanAll(toScan.filter(isUnknown), build.waveSize)
  build.failed = new Set(toScan.filter(isUnknown).map(addressOf))
  if (rest.length > 0) await emit(build, PHASE.partial)
}

// The pets on screen get fresh market data, with the token price call. Up to twice, because
// new prices can move a different token into the top 20.
const refreshPets = async (build) => {
  const refreshed = new Set()
  const isNew = (address) => !refreshed.has(address)

  for (let round = 0; round < 2; round += 1) {
    await lookAt(build, PHASE.partial)

    const addresses = build.pets.filter(isNew)
    if (addresses.length === 0 || !isOpen(build)) return

    addresses.forEach((address) => refreshed.add(address))
    rememberAll(await getTokenSnapshots(addresses, { detail: false }))
  }
}

// Full detail for these tokens, waiting at most timeoutMs. What answered is remembered.
const fetchDetail = async (addresses, { timeoutMs, signal = null, ranks = null }) => {
  const startedAt = Date.now()
  const fresh = await getTokenSnapshots(addresses, { detail: true, timeoutMs, signal, ranks })
  const timedOut = Date.now() - startedAt >= timeoutMs
  const aborted = Boolean(signal?.aborted)

  rememberDetails(fresh, { timedOut, aborted, ranks })
}

const detailPass = async (build, addresses, timeoutMs) => {
  if (addresses.length === 0 || !isOpen(build)) return false

  const ranks = new Map(build.pets.map((address, index) => [address, index]))
  await fetchDetail(addresses, { timeoutMs, signal: build.signal, ranks })

  return true
}

// Pets without full detail first, then old detail. A poll refreshes only a few old ones and
// waits less: what does not answer in time lands in the cache for the next poll.
const detailPasses = async (build) => {
  const { rules } = build
  const { missing, stale } = pickForDetail({
    addresses: build.pets,
    detailOf,
    now: Date.now(),
    maxAgeMs: DETAIL_MAX_AGE_MS
  })

  if (build.lastOnly) {
    const due = [...missing, ...stale.slice(0, rules.staleDetailPerPoll)]
    await detailPass(build, due, rules.pollTimeoutMs)

    return
  }

  const due = [...missing, ...stale]
  const first = due.slice(0, DETAIL_CHUNKS[0])
  const rest = due.slice(DETAIL_CHUNKS[0])

  const ranFirst = await detailPass(build, first, rules.detailTimeoutMs)
  const moreToCome = ranFirst && rest.length > 0
  if (moreToCome) await emit(build, PHASE.partial)

  await detailPass(build, rest, rules.detailTimeoutMs)
}

// Detail moves values (the pools we believe, the cap to what one sale fetches), so a coin can
// move into the pet places after the passes picked theirs. Without this it went out in the last
// line with no detail, and "Still loading their full check-ups" stayed until the page's next
// catch-up poll, 20 s after the load (a tester, real wallet: about 27 s). One short pass
// for those, before the last line.
const lateDetailPass = async (build) => {
  await lookAt(build, PHASE.partial)

  const { missing } = pickForDetail({
    addresses: build.pets,
    detailOf,
    now: Date.now(),
    maxAgeMs: DETAIL_MAX_AGE_MS
  })

  await detailPass(build, missing, build.rules.pollTimeoutMs)
}

/**
 * Takes the wallet's holdings from readHoldings, read by the route first so a bad wallet gets
 * a plain error before streaming starts. Calls `onPhase(habitat)` after each step that found
 * something; with `lastOnly` it calls it once, at the end, which suits polling. When `signal`
 * aborts (the page went away), it stops before the next step and sends nothing more.
 * Ghost cards go out slim, without their check-up (see habitatOf). `knownDates` (mint to Unix
 * ms) replaces the purchase date lookups, for the popular coins' pretend bags.
 */
export const buildHabitat = async (input) => {
  const { wallet, holdings, onPhase, lastOnly = false, signal = null } = input
  const { knownDates = null } = input
  const plan = planOf()
  const rules = RULES[plan]
  const held = heldOnly(holdings)

  const build = {
    wallet,
    plan,
    rules,
    held,
    bowlUsd: bowlUsdOf(holdings),
    tracked: scanOrder(held, { estimateOf }).slice(0, rules.walletLimit),
    waveSize: limitsOf(plan).tokensPerCall,
    dates: createDates(wallet, knownDates),
    onPhase,
    lastOnly,
    signal,
    pets: [],
    failed: new Set()
  }

  const knowsSome = build.tracked.some((holding) => marketOf(holding.address))
  if (knowsSome) await emit(build, PHASE.quick)

  await scan(build)
  await refreshPets(build)
  await emit(build, PHASE.partial)

  await detailPasses(build)
  if (!isOpen(build)) return

  if (!lastOnly) await lateDetailPass(build)
  if (!isOpen(build)) return

  await build.dates.settle(ACQUIRED_WAIT_MS)
  if (!isOpen(build)) return

  await onPhase(await lookAt(build, PHASE.full))
}

// A token whose info call answered has its core check-up. Without it after a timeout, the
// pass only got part of the way and the next poll tries again.
const levelOf = (snapshot, timedOut) => {
  const hasInfo = snapshot.answered.includes(ENDPOINTS.tokenInfo)

  return !timedOut || hasInfo
    ? DETAIL_LEVEL.full
    : DETAIL_LEVEL.partial
}

const TRADES_ENDPOINTS = [ENDPOINTS.poolTrades, ENDPOINTS.tokenTrades]

const isTradesEndpoint = (endpoint) => TRADES_ENDPOINTS.includes(endpoint)

// A pet that should have its trades read (it has a pool and is high enough in the wallet for
// the plan) but got no answer: the call was slow or failed.
const missedTrades = (snapshot, rank) => {
  const wanted = Boolean(snapshot.topPoolAddress) && rank < limitsOf().tradesTokens

  return wanted && !snapshot.answered.some(isTradesEndpoint)
}

// Token info said nothing about the authorities and the mint check on Solana did not answer in
// time (snapshots.js waits for it briefly).
const missedAuthorities = (snapshot) => {
  const infoAnswered = snapshot.answered.includes(ENDPOINTS.tokenInfo)
  const unknown = snapshot.hasMintAuthority === null && snapshot.hasFreezeAuthority === null

  return infoAnswered && unknown && !snapshot.answered.includes(MINT_ACCOUNT_SOURCE)
}

// What the health check reads (pet/engine/health.js): token info brings all four, the mint
// check on Solana the two authorities.
const healthFactsOf = (snapshot) => [
  snapshot.gtScore,
  snapshot.holders?.top10Percent,
  snapshot.hasMintAuthority,
  snapshot.hasFreezeAuthority
]

const isKnownFact = (value) => value !== null && value !== undefined

const hasHealthFacts = (snapshot) => healthFactsOf(snapshot).some(isKnownFact)

// Token info did not answer, but the pet still has a health check from earlier (retryOf
// covers a pet that has none).
const missedKnownInfo = (snapshot) => {
  const infoAnswered = snapshot.answered.includes(ENDPOINTS.tokenInfo)

  return !infoAnswered && hasHealthFacts(snapshot)
}

const missedCalls = (snapshot, rank) => {
  return missedTrades(snapshot, rank) ||
    missedAuthorities(snapshot) ||
    missedKnownInfo(snapshot)
}

// Its detail is filed as already old, so a later poll asks again while the pet still shows
// what it has. A slow call lands in the cache meanwhile, and a failed one is tried again.
const RETRY_SOON_MS = DETAIL_MAX_AGE_MS + 1

// A living pet whose health check did not answer, and that nothing earlier knows, is asked
// again soon, waiting longer after each miss, and shows as still being checked meanwhile. A
// failed token info call kept famous coins at "could not be checked" for the 10 minutes of
// DETAIL_MAX_AGE_MS (popular coins, 2026-12-09). After the last wait it shows as not checked,
// and is asked again with the old detail.
const HEALTH_RETRY_MS = [5_000, 15_000, 30_000, 60_000, 120_000]

// A pass that ran out of time (its calls land in the cache) or that the page left (its calls
// were dropped) is no miss: due again at once.
const retryOf = ({ merged, previous, counts, now }) => {
  const waits = !hasHealthFacts(merged) && !isDead(merged)
  if (!waits) return null

  const misses = (previous?.retry?.misses ?? 0) + (counts ? 1 : 0)
  const waitMs = counts
    ? HEALTH_RETRY_MS[misses - 1] ?? null
    : 0

  return { misses, at: waitMs === null ? null : now + waitMs }
}

const isRetrying = (retry) => Boolean(retry) && retry.at !== null

// The popular coins' authorities, read from Solana once (popular.js), as a snapshot that knows
// only those. They fill in last, after anything a call or memory knows.
const pinnedAuthoritiesOf = (address) => {
  const coin = POPULAR_COINS.find((row) => row.mint === address)
  if (!coin) return null

  const source = { endpoint: MINT_ACCOUNT_SOURCE, fetchedAt: POPULAR_AUTHORITIES_AT }

  return {
    address,
    hasMintAuthority: coin.hasMintAuthority,
    hasFreezeAuthority: coin.hasFreezeAuthority,
    sources: { hasMintAuthority: source, hasFreezeAuthority: source },
    answered: []
  }
}

const rememberDetails = (fresh, { timedOut, aborted = false, ranks = null }) => {
  const now = Date.now()

  for (const [index, snapshot] of fresh.entries()) {
    const previous = detailOf(snapshot.address)
    const withPrevious = withEarlierData(snapshot, previous?.snapshot)
    const withMarket = withEarlierData(withPrevious, marketOf(snapshot.address))
    const merged = withEarlierData(withMarket, pinnedAuthoritiesOf(snapshot.address))
    const rank = ranks?.get(snapshot.address) ?? index
    const filedAt = missedCalls(merged, rank) ? now - RETRY_SOON_MS : now
    const retry = retryOf({ merged, previous, counts: !timedOut && !aborted, now })

    const level = isRetrying(retry)
      ? DETAIL_LEVEL.partial
      : levelOf(snapshot, timedOut)

    rememberDetail(merged, level, filedAt, retry)
    rememberMarket(merged, now)
  }
}

const cardFor = async ({ snapshot, detail }) => {
  await recordSnapshots([snapshot])

  return cardOf({
    snapshot,
    holding: null,
    history: await historyOf(snapshot.address),
    now: Date.now(),
    detail
  })
}

// Batched data for one token, with the gaps filled from what memory knows about it.
const quickKnownOf = async (address) => {
  const [quick] = await getTokenSnapshots([address], { detail: false })
  rememberMarket(quick)

  return knownOf(address, Date.now()) ?? { snapshot: quick, detail: DETAIL.quick }
}

const hasNewFullDetail = (address, now) => {
  const recent = usableDetail(address, now)
  const isFull = recent?.level === DETAIL_LEVEL.full

  return isFull && now - recent.at <= DETAIL_MAX_AGE_MS
}

/**
 * One token as a pet, with no wallet. Calls `onPhase(view)` after the quick pass and again
 * with full detail, unless the token is not listed or its detail is already fresh. A
 * token the server already knows is sent from memory first, before any call. A token
 * Coingecko does not list (or a wallet address) comes back with `card.listed: false`.
 */
export const buildTokenView = async ({ address, onPhase, signal = null }) => {
  const plan = planOf()
  const rules = RULES[plan]

  const remembered = knownOf(address, Date.now())
  const viewOf = (phase, card) => tokenViewOf({ plan, phase, card, now: Date.now() })

  if (remembered) await onPhase(viewOf(PHASE.quick, await cardFor(remembered)))
  if (signal?.aborted) return

  const known = await quickKnownOf(address)
  const unlisted = known.snapshot.listed === false

  // A ghost gets its full detail too: on its own page the check-up waits for it.
  const done = unlisted || hasNewFullDetail(address, Date.now())

  // With a card from memory already sent, the next one to send is the full one.
  const sendQuick = done || !remembered

  if (sendQuick) await onPhase(viewOf(done ? PHASE.full : PHASE.quick, await cardFor(known)))
  if (done || signal?.aborted) return

  await fetchDetail([address], { timeoutMs: rules.detailTimeoutMs, signal })
  if (signal?.aborted) return

  const fullCard = await cardFor(knownOf(address, Date.now()))

  await onPhase(viewOf(PHASE.full, fullCard))
}

// A quick look at one token, for page titles and link previews. Batched calls only.
export const quickTokenCard = async (address) => cardFor(await quickKnownOf(address))

// The lay to rest check looks at this many tokens at most, and gives up on what has not
// answered after DEAD_CHECK_MS. A token without an answer is unknown, and unknown is never dead.
const DEAD_CHECK_LIMIT = 60
const DEAD_CHECK_MS = 15_000

// Tokens the habitat already showed as ghosts first, then tokens it never looked at, then the
// rest. This only decides which tokens get checked: the proof always comes from a new answer.
const deadCheckTierOf = (holding) => {
  const market = marketOf(holding.address)
  if (!market) return 1

  return isDead(market) ? 0 : 2
}

const byDeadCheckTier = (a, b) => deadCheckTierOf(a) - deadCheckTierOf(b)

const toDeadCheckOf = (holdings, mints) => {
  const wanted = mints ? new Set(mints) : null
  const isWanted = (holding) => !wanted || wanted.has(holding.address)

  return holdings
    .filter(isBurnCandidate)
    .filter(isWanted)
    .sort(byDeadCheckTier)
    .slice(0, DEAD_CHECK_LIMIT)
}

// tokens/multi answered for the token: it named a pool or said there is none.
const marketAnswered = (snapshot) => {
  const batchAnswered = snapshot.answered.includes(ENDPOINTS.tokensMulti)
  const poolAnswered = Boolean(snapshot.sources?.topPoolAddress)

  return batchAnswered && poolAnswered
}

const isProvenDead = (snapshot) => {
  return snapshot.listed === true && marketAnswered(snapshot) && isDead(snapshot)
}

// A drained token can come back from the batched call with a little liquidity left and no
// price. The token price call may still know one. Without a real price the value stays
// unknown, and the burn check skips the token. When the token price call answers and the
// token no longer looks dead, the newer answer wins and the token is left out.
const PRICE_CHECK_OPTIONS = {
  detail: false,
  prices: true,
  logos: false
}

const needsPrice = (snapshot) => snapshot.priceUsd === null && snapshot.liquidityUsd !== 0

const priceAnswered = (snapshot) => snapshot.answered.includes(ENDPOINTS.tokenPrices)

const withPricesFor = async (snapshots, msLeft) => {
  const unpriced = snapshots.filter(needsPrice).map((snapshot) => snapshot.address)
  if (unpriced.length === 0) return snapshots

  const priced = await withinMs(getTokenSnapshots(unpriced, PRICE_CHECK_OPTIONS), msLeft) ?? []
  const rechecked = new Map(priced.filter(priceAnswered).map((snapshot) => {
    return [snapshot.address, snapshot]
  }))

  const newest = (snapshot) => rechecked.get(snapshot.address) ?? snapshot

  return snapshots.map(newest).filter(isProvenDead)
}

const marketWaveOf = async (addresses, msLeft) => {
  const snapshots = await withinMs(getTokenSnapshots(addresses, SCAN_OPTIONS), msLeft)
  if (!snapshots) return []

  rememberAll(snapshots)

  return snapshots
}

/**
 * The wallet's ghosts, read on the server. Burning is final, so the lay to rest route only
 * trusts this list, never one sent by the browser. Always reads the wallet again, then asks
 * Coingecko about the cheap tokens only, in batched calls. `mints` can narrow the check down,
 * never widen it. Returns what is proven dead within the time limit.
 * @param {string} wallet
 * @param {{ mints?: string[]|null, timeoutMs?: number }} [options]
 */
export const deadHoldingsOf = async (wallet, options = {}) => {
  const { mints = null, timeoutMs = DEAD_CHECK_MS } = options
  const deadline = Date.now() + timeoutMs
  const { holdings } = await readHoldings(wallet, { fresh: true })
  const candidates = toDeadCheckOf(holdings, mints)

  const waveSize = limitsOf(planOf()).tokensPerCall
  const waves = wavesOf(candidates.map((holding) => holding.address), waveSize)
  const msLeft = () => Math.max(0, deadline - Date.now())
  const answers = await Promise.all(waves.map((wave) => marketWaveOf(wave, msLeft())))
  const provenDead = await withPricesFor(answers.flat().filter(isProvenDead), msLeft())

  const dead = new Map(provenDead.map((snapshot) => [snapshot.address, snapshot]))

  const isProvenHolding = (holding) => dead.has(holding.address)

  return candidates.filter(isProvenHolding).map((holding) => {
    const snapshot = dead.get(holding.address)

    return { holding: valued(holding, snapshot), snapshot }
  })
}
