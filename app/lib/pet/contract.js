// Shared vocabulary for the data layer, the mood engine, the pet renderer and the UI.
// Every module imports these names instead of typing the strings again.

export const NETWORK = 'solana'

// Life stage comes from how long the wallet has held the token. A ghost is a dead token.
export const STAGES = ['egg', 'baby', 'kid', 'adult', 'elder', 'ghost']

// Mood comes from price action, best to worst.
export const MOODS = ['ecstatic', 'happy', 'calm', 'worried', 'sad', 'devastated']

// Conditions stack on top of the mood. Each one maps to one real signal.
export const CONDITIONS = {
  asleep: 'Almost nobody trades it',
  thin: 'Its pools are draining, so there is less to sell into',
  packing: 'A few wallets are dumping a real share of its pools',
  nervous: 'The price is swinging hard',
  news: 'Fresh news about it',
  crowd: 'More holders are piling in',
  leash: 'Someone can still mint or freeze it',
  stuck: 'Your bag is too big for its pools to sell without moving the price'
}

// `info` is a number with no good or bad to it, like a price move: shown without a mark.
export const VERDICTS = ['good', 'watch', 'bad', 'unknown', 'info']

// What the pet asks its owner to do. The market creates the need, the owner answers it.
// feed, meal, skip and gift are about money: feed a hungry pet, eat a planned meal, skip a
// planned meal while sick, take some profit.
export const NEEDS = [
  'greet',
  'comfort',
  'celebrate',
  'checkup',
  'read',
  'rest',
  'farewell',
  'feed',
  'meal',
  'skip',
  'gift'
]

// Whether the pet wants to be fed (buy a little more of it), from the market and its health.
export const APPETITES = ['hungry', 'peckish', 'full', 'sick', 'none']

/**
 * One data point with where it came from, so the UI can show the Coingecko call behind it.
 * @typedef {Object} Source
 * @property {string} endpoint Coingecko API path, for example
 *   '/onchain/networks/solana/tokens/{address}/info'
 * @property {number} fetchedAt Unix ms
 */

/**
 * Normalised Coingecko data for one token. Every field except `address` can be null when the
 * API plan does not include it or the call failed. Nothing downstream may assume a value.
 * @typedef {Object} TokenSnapshot
 * @property {string} address Mint address
 * @property {string|null} name
 * @property {string|null} symbol
 * @property {string|null} imageUrl
 * @property {string[]|null} palette Three to five hex colours taken from the logo, strongest first
 * @property {LogoPixels|null} [logoPixels] The logo as a tiny pixel picture, read with the palette
 * @property {string|null} coinId Coingecko coin id when the token is listed
 * @property {{ coinId: string, symbol: string }|null} asset The coin a wrapped or bridged token
 *   stands for, whose price, changes, volume and news it takes: wrapped SOL is SOL, cbBTC is BTC
 * @property {Rwa|null} rwa What a tokenized stock, fund or commodity tracks and who issues it,
 *   null for any other token (coingecko/rwa.js)
 * @property {string|null} description From token info, cut to about 400 characters
 * @property {string[]|null} categories From token info. Null until token info has answered
 * @property {number|null} priceUsd
 * @property {PriceChange} change Percent
 * @property {{ h1: number|null, h24: number|null }} volumeUsd
 * @property {{ h1: Txns|null, h24: Txns|null }} txns
 * @property {number|null} liquidityUsd The money in the token's pools. From its pool list once
 *   the detail has loaded: the pools that look real, added up. Before that the token-level total
 * @property {LiquidityPools|null} liquidityPools The pools that liquidity added up, and the odd
 *   ones it left out. Null when liquidity is the token-level total
 * @property {number|null} marketCapUsd
 * @property {number|null} fdvUsd
 * @property {string|null} topPoolAddress The main pool: the biggest real one, not the newest
 * @property {number|null} poolCreatedAt Unix ms the main pool was created. Not the token's age
 * @property {number|null} launchedAt Unix ms the token most likely started trading: its oldest
 *   pool, and for a listed coin the earlier of that and Coingecko's first price. Null when it
 *   could not be told, which is always the case before the token's detail was loaded
 * @property {UsualVolume|null} usualVolume The last 24 hours of trading against a usual day
 * @property {{ t: number, close: number }[]|null} dailyPrices One price a day for the last 30
 *   days, oldest first, from the same call as `usualVolume` (the coin chart, else the pool's
 *   day candles, each close timed at the end of its day)
 * @property {number[]|null} [sampleMonth] The sample's own last 30 day closes, oldest first:
 *   only sample coins have it, for "pick the plan" (school/lessons.js). Real coins use
 *   `dailyPrices`
 * @property {number|null} gtScore 0 to 100
 * @property {{ count: number|null, top10Percent: number|null }} holders
 * @property {boolean|null} hasMintAuthority
 * @property {boolean|null} hasFreezeAuthority
 * @property {boolean} isStablecoin
 * @property {SellPressure|null} sellPressure
 * @property {number|null} holdersChange7d Percent
 * @property {{ pool: string, poolUsd: number|null, events: { kind: 'add'|'remove', usd: number,
 *   at: number }[] }|null} liquidityEvents The main pool's 50 newest liquidity events, for a
 *   PumpSwap or Meteora DAMM v2 pool only (the call knows no other); null when not asked or
 *   it failed
 * @property {NewsItem[]} news Newest first, empty when none or not on this plan
 * @property {Object<string, Source>} sources Keyed by field name
 * @property {string[]} [answered] The endpoints that answered for this snapshot
 * @property {boolean|null} [listed] true when Coingecko answered and knows the token, false when it
 *   answered and does not know it, null when it did not answer. Only a listed token can be a ghost.
 * @property {number} fetchedAt Unix ms
 */

/**
 * How much a token trades on a usual day, the median of the last days, for its energy.
 * @typedef {Object} UsualVolume
 * @property {number} usualUsd
 * @property {number} todayUsd The last 24 hours
 * @property {number} days How many full days the usual day is taken from, 7 or more
 * @property {'coin'|'pool'} basis 'coin' is all markets from Coingecko's coin data, 'pool' the
 *   main pool on Solana
 */

/**
 * A token logo as a tiny round pixel picture (see app/lib/logoPixels.js).
 * @typedef {Object} LogoPixels
 * @property {number} size Pixels across and down
 * @property {string[]} colours Hex colours, most used first
 * @property {string[]} rows One string per row: an index into colours per pixel, '.' see-through
 */

/**
 * @typedef {Object} PriceChange
 * @property {number|null} m5
 * @property {number|null} h1
 * @property {number|null} h6
 * @property {number|null} h24
 */

/**
 * @typedef {Object} Txns
 * @property {number} buys
 * @property {number} sells
 * @property {number} buyers
 * @property {number} sellers
 */

/**
 * Who is selling, from recent trades.
 * @typedef {Object} SellPressure
 * @property {number} windowMinutes
 * @property {number} buyVolumeUsd
 * @property {number} sellVolumeUsd
 * @property {number} [buyCount] Buys in the window
 * @property {number} [sellCount] Sells in the window
 * @property {number} topSellersCount How many wallets were counted as the top sellers
 * @property {number} topSellersVolumeUsd
 * @property {number} topSellersShare Share of all sell volume, 0 to 1
 */

/**
 * A tokenized stock, fund or commodity, from Coingecko's real world asset data.
 * @typedef {Object} Rwa
 * @property {string|null} issuer Who issues the token, for example 'xStocks'
 * @property {string|null} name The real asset, for example 'Tesla'. Null for a token made after
 *   the bundled list was built
 * @property {string|null} symbol The real asset's ticker, for example 'TSLA'
 * @property {'stock'|'etf'|'commodity'|null} type
 */

/**
 * @typedef {Object} NewsItem
 * @property {string} title
 * @property {string} url
 * @property {string|null} source
 * @property {number} publishedAt Unix ms
 */

/**
 * One token in the wallet. Native SOL is listed under the wrapped SOL mint with no token account.
 * @typedef {Object} Holding
 * @property {string} address Mint address
 * @property {number} amount In whole tokens
 * @property {number|null} decimals
 * @property {number|null} valueUsd Capped at the money in the token's pools, and for a bag 10% to
 *   100% of its pools at what one sale fetches (saleUsd), whichever is smaller
 * @property {number|null} [listedValueUsd] Amount times the listed price, before that cap
 * @property {number} [saleUsd] What one sale of a bag 10% to 100% of its pools would fetch
 * @property {'sale'|'pools'|'listed'|'ghost'} [valueKind] Which number valueUsd is (bag.js
 *   valueKindOf), set on cards: 'sale' says "about", 'pools' says "up to", 'ghost' shows no
 *   dollars ("Can't be sold")
 * @property {number|null} acquiredAt Unix ms of the first time the wallet received it
 * @property {'known'|'loading'|'unknown'} [acquiredAtStatus] Whether the date lookup has finished
 * @property {string|null} tokenAccount
 * @property {'token'|'token-2022'|null} tokenProgram
 */

/**
 * @typedef {Object} LiquidityPools
 * @property {{ name: string|null, reserveUsd: number|null }[]} counted Deepest first
 * @property {{ name: string|null, reserveUsd: number|null }[]} leftOut Deepest first
 */

/**
 * Past readings the server kept for a token, oldest first. Used for trends.
 * @typedef {Object} HistoryPoint
 * @property {number} t Unix ms
 * @property {number|null} liquidityUsd
 * @property {'pools'|'token'} [liquidityFrom] Where liquidityUsd came from: the pools that look
 *   real, or the token-level total. Missing on readings saved before 2026-12-09: the total
 * @property {number|null} holdersCount
 * @property {number|null} priceUsd
 */

/**
 * One line in the pet's check-up: a real number, a verdict and plain words.
 * @typedef {Object} Vital
 * @property {string} key For example liquidity, liquidityChange, gtScore, topHolders,
 *   mintAuthority, freezeAuthority, holders, marketCap or bag. The row's id is `checkup-<key>`
 * @property {string} label
 * @property {number|string|null} value
 * @property {string} display Formatted for people, for example '$41.2K' or 'unknown'
 * @property {'good'|'watch'|'bad'|'unknown'|'info'} verdict
 * @property {string} explanation One plain sentence
 * @property {Source|null} source Null when this exact field was not fetched
 * @property {string} [workedOut] One plain sentence, set when Longtails works the value out
 *   itself from more than a single Coingecko field
 */

/**
 * One check that cost the pet health points.
 * @typedef {Object} HealthPart
 * @property {string} key The `key` of the check-up row (Vital) that explains it
 * @property {string} label That row's label
 * @property {number} points A negative whole number
 * @property {string} text One plain sentence, for example 'Only $41.2K in its pools to trade
 *   against.'
 */

/**
 * Everything the renderer and the UI need to show one pet.
 * @typedef {Object} PetState
 * @property {string} address Mint address, also the pet id
 * @property {string} name
 * @property {string} symbol
 * @property {string|null} imageUrl
 * @property {string[]|null} palette
 * @property {LogoPixels|null} [logoPixels] For a pet with no animal, which wears its logo
 * @property {number} seed Stable number derived from the address, drives the pet's looks
 * @property {{ species: string|null, items: string[] }} kind What the coin is, so the pet can
 *   look like it (see pet/kind.js). No species and no items until something matches
 * @property {'egg'|'baby'|'kid'|'adult'|'elder'|'ghost'} stage
 * @property {boolean} isStablecoin
 * @property {'stablecoin'|'bridged'|'wrapped'|'staking'|'tokenized'|null} backing What backs the
 *   token (pet/engine/backing.js), null for one backed by nothing but demand
 * @property {Rwa|null} rwa The snapshot's `rwa`: what a tokenized asset tracks and who issues it
 * @property {number|null} priceUsd The price now, for the school's sums
 * @property {{ t: number, close: number }[]|null} dailyPrices The snapshot's daily prices of the
 *   last 30 days, for the lessons' real past days (school/pastDays.js)
 * @property {number[]|null} sampleMonth The snapshot's `sampleMonth`: a sample coin's own last
 *   30 day closes, null for every real coin
 * @property {boolean} hasPool Whether the token has a main pool, so a price chart and a month of
 *   "Beat the plan" to play on
 * @property {'ecstatic'|'happy'|'calm'|'worried'|'sad'|'devastated'} mood
 * @property {number} energy 0 to 100
 * @property {string} energyText One plain sentence on what the energy means, for example
 *   'Trading is about twice its usual day.'
 * @property {number} health 0 to 100
 * @property {HealthPart[]} healthParts What cost the health points, biggest first. 100 plus all
 *   the points is the health. Empty when nothing cost anything
 * @property {string[]} conditions Keys of CONDITIONS, most important first
 * @property {Vital[]} vitals
 * @property {string} headline The single most important thing, in plain words with a number
 * @property {Appetite} appetite
 * @property {{ amount: number, valueUsd: number|null, listedValueUsd: number|null,
 *   saleUsd?: number, acquiredAt: number|null }|null} holding listedValueUsd is amount times
 *   the listed price, before valueUsd's cap (the pools, or saleUsd for a big bag)
 * @property {number} updatedAt Unix ms
 */

/**
 * Whether the pet wants food, that is a little more of the coin bought with USDC.
 * hungry: a real dip and it looks healthy. peckish: it can eat any time. full: up a lot, or
 * the bag is already too big for its pools. sick: too sick to eat, whatever the price does.
 * none: it is never fed (ghosts, eggs, stablecoins, SOL, USDC, no price).
 * @typedef {Object} Appetite
 * @property {'hungry'|'peckish'|'full'|'sick'|'none'} level Never 'hungry' from the engine: a
 *   price move does not make a pet ask for food. 'full' is a bag too big to sell
 * @property {string} reason One short plain sentence, with a number where there is one
 * @property {boolean} caution A sick pet or a crash: say a plain caution where a meal is bought
 */

/**
 * What the owner has done for one pet. Kept on the device.
 * @typedef {Object} CareRecord
 * @property {number} bond 0 and up, no cap. Its level is in game/levels.js
 * @property {number} daysTogether Days with any care or play. Only ever goes up
 * @property {string|null} lastCheckInDay 'YYYY-MM-DD' in UTC
 * @property {number} firstSeenAt Unix ms
 * @property {Object<string, number>} answered Need kind to the Unix ms it was last answered
 */

/**
 * @typedef {Object} Need
 * @property {'greet'|'comfort'|'celebrate'|'checkup'|'read'|'rest'|'farewell'|'feed'|'meal'|
 *   'skip'|'gift'} kind
 * @property {string} prompt What the pet says, in plain words: how it feels, never what to do
 *   with money
 * @property {string|null} sides For a money need, one line with both sides of it, shown with
 *   the reason. Null for the others
 */

/**
 * A pet's meals, kept on the device per wallet and token (see pet/meals.js). Plain JSON.
 * @typedef {Object} MealRecord
 * @property {MealPlan|null} plan
 * @property {MealEntry[]} log Oldest first, at most MAX_MEAL_LOG entries
 * @property {{ meals: number, fedUsd: number, tokens: number }} earlier Sums of the fed entries
 *   dropped from the front of the log, so the stats stay whole
 */

/**
 * @typedef {Object} MealPlan
 * @property {number} amountUsd Dollars of USDC per meal, rounded to cents
 * @property {'day'|'week'} every
 * @property {number} startAt Unix ms of the first meal. Meal n is due at startAt + n * every
 */

/**
 * One line of the meal log. A fed entry has amountUsd, tokens, priceUsd and signature. A
 * skipped entry has sick. dueAt is the planned meal it answered, or null for an extra feed.
 * @typedef {Object} MealEntry
 * @property {'fed'|'skipped'} type
 * @property {number} at Unix ms
 * @property {number|null} dueAt Unix ms of the planned meal it answered
 * @property {number} [amountUsd] USDC spent
 * @property {number} [tokens] Whole tokens bought
 * @property {number} [priceUsd] Price paid per token: amountUsd / tokens
 * @property {string|null} [signature] The buy transaction
 * @property {boolean} [sick] Whether the pet was sick when the meal was skipped
 */
