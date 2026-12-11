# Longtails

Your coins, as little pets. Play a few minutes a day and learn to invest.

**The problem.** Today a wallet shows what each coin is worth and how its price moved, with a chart for every one. What it doesn't do is teach how to invest. That part is left to charts and dry videos. It is boring, so it is easy to give up, or to learn by losing money.

**Who it is for.** The casual holder: someone who bought a few coins, keeps them in a wallet and checks the price now and then. Not a trader, and no plan for when to buy more or when to sell.

**Longtails turns that wallet into a game.**

- Every coin is a pet to look after.
- Looking after it teaches investing by doing: buying in steps and selling in steps (called DCA in and DCA out), a few minutes a day. First by playing, then with real money.
- A basket is a set of pets that eat together: pick the pets, one amount and how often, and one tap buys a little of each coin.

**How it reaches people who are new.** A holder can share a win as a challenge. The friend plays the same month in the browser with no wallet and no money, and can then meet pets of their own.

Longtails turns the tokens in a Solana wallet into pets. Live CoinGecko data sets each pet's mood, energy and health, so you can see which coin needs you without reading a chart. Around the pets is a small school: 21 short lessons, a daily quiz and three mini games that teach buying on a plan, reading a coin's risk, selling, staying calm and what trading costs. Every question is built from the real numbers of the coins in your own wallet.

Built for the Long Tail hackathon by CoinGecko API and Superteam. Track: Consumer Apps.

## Try it

1. Open https://longtails-five.vercel.app and click "Enter wallet address".
2. Paste any Solana wallet address and click "Show the pets". It is view only, there is nothing to sign.

Want to see a full wallet? Paste this one:

```
G5G4hUkfhThtQ99jHjap6anQcfyEpo9R4GSRn4QfdgGc
```

It holds well-known coins as pets (BONK, WIF, JUP, POPCAT, PYTH and SOL) next to small ones (USELESS, MEW, arc). Most of them can be fed, so it is a good one for the basket. The screenshots and the demo video use it. On the site, "No wallet yet? See an example wallet" under the address field opens the same one.

Want to see a stock as a pet? Open https://longtails-five.vercel.app/t/XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB. It is Tesla's stock as a token (TSLAx), with no wallet needed.

Want to see a graveyard? Paste this one:

```
86xCnPeV69n6t3DnyGvkKobf9FdN2H9oiVDdaMpo2MMY
```

It is a well-known wallet that strangers send tokens to all the time. That gives it SOL, about 20 small coins, a pen of copycats and more than 170 dead tokens as ghosts.

Both are public wallets, and the app only reads them. What they hold can change from day to day.

To feed or trim with your own wallet, connect with Phantom. Solflare shows "Scam site detected" on many new sites right now, this one included, and will not sign.

![Habitat](docs/screenshots/habitat.png)

| Pet sheet | Feeding | Check-up with "Show the data" | Lay to rest |
|---|---|---|---|
| ![Pet sheet](docs/screenshots/pet-sheet.png) | ![Feeding](docs/screenshots/feeding.png) | ![Check-up](docs/screenshots/check-up.png) | ![Lay to rest](docs/screenshots/lay-to-rest.png) |

| Lesson | Beat the plan | Daily month with a friend | Share card | Your week |
|---|---|---|---|---|
| ![Lesson](docs/screenshots/lesson.png) | ![Beat the plan](docs/screenshots/beat-the-plan.png) | ![Daily month](docs/screenshots/daily-month.png) | ![Share card](docs/screenshots/share-card.png) | ![Your week](docs/screenshots/your-week.png) |

The habitat, the pet sheet, the check-up and the share card show the first wallet from "Try it" with live CoinGecko data. Beat the plan is a real month of SOL prices. The daily month is a real coin's month (TRUMP), played from a friend's link. The lesson, feeding, lay to rest and Your week show example data.

## What it does

The pets:

- Paste any Solana wallet address, or connect your wallet. Pasting is view only, with nothing to sign.
- Each pet looks like its coin, in pixel art drawn by code, so any token gets a pet the moment it is seen. A dog coin is a dog, a frog coin is a frog, a hat coin wears a hat, and every pet takes the colour of the token's logo.
- The 20 most valuable tokens you can sell become pets in one scene. The rest are counted. Happy pets dance, worried pets frown, crashing pets cry under a rain cloud.
- Each pet tells you the one thing that matters most right now, in plain words with a number. For example "Liquidity is down 59% since yesterday".
- Tap a pet for its check-up: up to 15 real numbers, each with a verdict and a one-line explanation. "Show the data" shows which CoinGecko call each number came from and when, and marks the numbers the app worked out itself. At most three pets ask for a check-up each day, and each of them says so in its own speech bubble.
- **Stocks are pets too.** A tokenized stock, fund or gold token is a pet like any coin: Tesla, Nvidia, an S&P 500 fund, gold. CoinGecko lists 1,433 of them on Solana, from 14 issuers. The pet's sheet says "Tokenized stock", and its check-up starts with what it tracks and who issues it: "TSLAx is a tokenized stock from xStocks, meant to follow the price of Tesla (TSLA). Holding it is not holding the real asset: you count on xStocks to back each one." It is judged as what it is: that the issuer can make more of it or freeze it is said plainly and costs no health, while thin pools still do.
- Pets grow with how long you have held the token: egg, baby, kid, adult, elder.
- Dead tokens become ghosts in a graveyard. Copycats ("Not the real SOL. Same name, different coin.") and bags bigger than their pools go in a pen, out of the wallet's total. Coins nobody traded in the last 24 hours are counted apart too ("plus 10 nobody traded today"). A ghost asks for nothing: no treats, no meals, no questions, and its bag says "Can't be sold".
- **Market mood.** A weather frog in a jar stands in the habitat's sky and climbs its ladder to CoinGecko's real Fear and Greed index. Tap it for its last 30 days and one question a day: over the last year, was one of your coins cheaper to feed on the frog's 30 lowest days or its 30 highest? The answer shows the real average prices, next to every day, and a right answer earns a treat. Next offers the question once a day.
- **A stray a day.** Once a day a small coin you do not hold walks into the habitat with a "Stray" tag. It comes from CoinGecko's coin filter: the 20 coins on Solana with a market cap of $250K to $5M that traded the most in the last 24 hours, and the date picks one, so nobody chooses it and it is not a tip. Tap it for its market cap, what was traded and the day's move, and one question from its real check-up ("Which of these is my problem?"). A right answer earns a treat, and its full check-up is one tap away. For example BLZ on 11 Dec 2026: $1.5M traded in a day across all markets, but only $5.3K in its pools on Solana to sell into.

The school:

- **21 lessons in 7 units**: Buying well, Read your pet, Can you get out?, Selling well, Staying calm, Costs and traps, The long game. The first two open on day one, then one new unit a day. A lesson is one idea in one sentence, then a handful of questions: first one about the idea, then trade-offs ("What does trimming a quarter give you, and what does it cost?") and at most two sums with the numbers of your own coins. A sum you can work out is a choice between the right number and common mistakes, each with its reason. A missed question comes back until you get it right, and a question you got right rests for a week. Mistakes matter: a round stops at the third wrong answer, retries included, and does not count, and you try again with new numbers.
- **Nothing is advice.** The lessons explain what a number means and why it matters. They never say what to buy or sell, and they only teach what holds in any market: buying the same dollars each time pays at or under the plain average of the prices, nobody knows the best day ahead, a plan does not stop a coin from falling, a 50% fall needs a 100% rise.
- **Three goals a day**: learn (a lesson or the quiz, which opens once a day and never repeats a question from that day's lesson), care (answer a pet's own question, or the question on a sick pet's check-up, which hides the answer until you have picked and changes from day to day) and guess (up, flat or down by tomorrow, measured from the price at your guess. Each coin has its own flat band, sized from how much it usually moves in a day, so up, flat and down are about equally likely). Your guess record is shown next to what always saying "flat" would have scored, because nobody knows tomorrow.
- **The day's lesson follows the day's news.** When a pet's pools drain or its price falls hard, the next step says so ("MRKT's pools are draining. Today: Pools.") and the round opens on that pet.
- **Beat the plan.** The second thing a new player does. A month of prices plays a day at a time. You pick the days to buy with 10 pretend dollars, and a plan buys on days 1, 4, 7 and so on to 28. Months that ended up, down and flat come in a mixed order, and the rounds go round your pets. At the end you see who paid less per coin and one line about that month's shape. The score always comes with the reminder that who wins a month is mostly luck. Picking days wins when the month goes your way and loses when it does not. The plan never has to guess. A round where you never buy does not count.
- **Month ladder.** Six made-up months, one more each day: a slow climb, a crash, a round trip, a spike, a flat month and a coin on its way to zero. You only see a month's number until you have played it. Each one ends with one true line and its proof from your own round, for example "A plan does not stop a fall. It kept buying after the crash, and the price ended lower still." Clearing a month gives a stamp, and all six give a calendar hat. Then a second ladder opens with six more months (a double dip, a late drop, a fake-out, a staircase, a V and one jump), and clearing those wins a sundial for the habitat.
- **Daily month.** Every day there is one real month of one real coin, the same for every player, with the coin's name hidden and the prices scaled so day 1 is $1.00. You play it like Beat the plan, and the end shows which coin and which 30 days it was ("This was BONK, 3 Nov to 2 Dec 2025"), with the reminder that a past month says nothing about the next one. It pays one treat for playing, the same whether you or the plan paid less, because who wins a month is mostly luck. It never runs out.
- **Walk.** The pet runs along its own price chart of the last 24 hours and jumps for treats. The pet has three jumps, shown as stars over its head, and they refill when you stop tapping, so mashing gets nothing. Holding jumps higher. Walls only stop the pet for a moment. Thorns and holes cost treats. It ends with one question about the chart the pet just walked: where would $1 have bought the most coins, or the fewest?
- **Meal plans are a DCA you can see.** "Feed $5 every week": the pet asks when a meal is due. In a view-only wallet the meals are pretend, with the pool's fee and slippage taken off. A chart shows every buy and your average price, next to the plain average of the prices you bought at.
- **Rewards follow thinking, never tapping.** Right answers earn treats and bond. Treats feed pets (bond unlocks hats and other looks, in a different order for each pet) or buy things for the habitat in the treat shop: a ball, a tree, a tent, a rainbow, and three big ones to save for (a treehouse, a fountain and a hot-air balloon). The pets walk over and use them. Finishing a unit unlocks that unit's hat, and you pick which pet wears it first. A day flame counts the days you played, and it never resets.
- After the last lesson there is a practice round every day, with fresh numbers and a star to earn on each lesson. The lessons take turns, the one you practised longest ago first.
- **Your week.** After 7 days of play you get your own numbers for the week: guesses right next to what random picks get, Beat the plan rounds, lessons passed, meals fed and missed, ladder months cleared. One lesson line is tied to them, for example that a week of guesses is too few to tell luck from skill. It leads into a **week test**: 8 questions across everything you have opened, the ones you missed that week first, with a grade and treats for every grade.

Sharing:

- **Share cards.** Every win has a Share button: a level, a rank, a finished unit, a day flame, a week, a week test, a Beat the plan round, a ladder month, a ghost, or all your pets. It makes a link with a picture of your pet, and a post for X that you send yourself. A link holds no free text and no wallet address, unless you choose to show the address on the card of all your pets.
- **24 badges** on a shelf in the school, each with how far along you are.
- **Challenge a friend.** After a ladder month or the daily month you can send the same month. Your friend plays it in the browser, no wallet needed, and the end shows both rounds on one chart: you, your friend and the plan. "Send it back" returns the result, so the sender sees both too. The daily month shares like a daily puzzle: its number, a row of 30 squares for the days you bought, and no coin name.
- **Pet visits.** Send a pet to visit a friend. It stays in their habitat for a day and brings 3 treats. They can send one back as a postcard. Postcards from different friends add up: 1 gets a stamp, 3 a friendship scarf, 10 a mailbox for the habitat.

With a connected wallet:

- **Feeding is a small buy.** The USDC in your wallet is the food bowl. You feed a pet $1, $5, $20 or your own amount: one swap of USDC into its coin, signed by you. A pet only asks for food when a meal you planned is due. A dip or a pump never makes it ask. When the coin looks bad (big sellers, pools draining, poor health) the pet is too sick to eat and says why. Nothing ever buys on its own.
- **The basket.** Pick up to 8 of your pets, one amount ($5, $10 or $20) and every day or every week. When a meal is due, one tap feeds them all: the amount split evenly, and one signed swap per pet, the same feed as on each pet's own sheet. A pet too sick to eat, or a bowl too low, is skipped and says why. Cancel one signature and it stops, keeping what was fed. In a view-only wallet the meals are pretend and nothing is bought. One line shows what the basket would be worth now if it had been fed for the last 30 days, from real CoinGecko daily prices, with the reminder that past prices say nothing about the next month.
- Trim 25%, trim 50% or sell all of a token into USDC.
- "Lay to rest" burns a dead token and closes its account, so the SOL locked in it comes back to you.

Also:

- The first time you open a habitat, three short cards explain what a pet is, what a tap does and what to do each day.
- Any token has its own page at `/t/<token address>` with a share image that shows the pet in its current mood.
- Works as a phone web app. It uses Mobile Wallet Adapter in Chrome on Android.
- All game progress is kept on your device. There is no account and no database.

## Run it

You need Node 22.13 or newer, or Node 24.

1. Install the packages:

   ```bash
   npm install
   ```

2. Copy the example settings:

   ```bash
   cp .env.example .env.local
   ```

3. Open `.env.local` and paste your CoinGecko API key after `COINGECKO_API_KEY=`. Set `COINGECKO_API_PLAN` to `pro` for an Analyst or other paid key, or `demo` for a free demo key.

4. Start it:

   ```bash
   npm run dev
   ```

5. Open http://localhost:3000

It also runs with no key at all. Then it reads the same data from the public GeckoTerminal API, which is slow and rate limited, so use that for a quick look only. Without a key the first pets still show in seconds, but the full check-ups of a big wallet can take 10 minutes or more, and some rows stay "not known".

No wallet? Paste the address from "Try it" at the top of this page.

### Settings

| Name | Needed | What it is |
|---|---|---|
| `COINGECKO_API_KEY` | For real use | Your CoinGecko API key. Stays on the server. |
| `COINGECKO_API_PLAN` | With a key | `pro` or `demo`. |
| `HELIUS_RPC_KEY` | No | A Helius API key for the Solana RPC. Without one the public RPC is used, which is slower. |
| `JUPITER_API_KEY` | No | Raises Jupiter's rate limit for sell quotes. |
| `SITE_URL` | No | The public address of the site, like `https://example.com`. Used for the links in share previews. |
| `LONGTAILS_CACHE_DIR` | No | Folder for the two small cache files. Defaults to `.cache`. |

### Other commands

| Command | What it does |
|---|---|
| `npm test` | Runs the tests |
| `npm run lint` | Runs the linter |
| `npm run build` | Builds for production |
| `node scripts/rules-check.mjs` | Checks the code style rules |

### Pages

| Page | What it is |
|---|---|
| `/` | Start page |
| `/w/<wallet address>` | The habitat of a wallet |
| `/s/<code>` | A share card: a win, a badge, a challenge or a visiting pet |
| `/t/<token address>` | One token as a pet, made for sharing |
| `/pop/<wallet address>` | The small pop-out window |
| `/lab` | Every stage, mood and condition side by side |
| `/lab/run`, `/lab/plan` | The walk and Beat the plan on their own |
| `/lab/flows` | The sell, feed and lay to rest screens with example data |
| `/lab/flows/steps` | A feed and a trim played step by step with example data, no wallet needed |

## How CoinGecko API is used

CoinGecko data decides how every pet looks and acts. Mood, energy, health and most warnings come from CoinGecko numbers, and the app shows which call each one came from. Two things come from elsewhere: what is in the wallet is read from Solana, and the liquidity trend compares CoinGecko readings the app saved earlier.

| What the pet shows | CoinGecko endpoint | Plan |
|---|---|---|
| Mood (24h price change) | `/onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` and `/onchain/simple/networks/solana/token_price/{addresses}` | All |
| Energy (trading volume against pool size), asleep when almost nobody trades | Same two calls | All |
| Thin (liquidity leaving the pool), ghost (no pool, or under $1,000 and no trades) | Same two calls, plus the app's own 48 hour history of them | All |
| Price, last hour and 24h change and size of SOL, USDC and USDT (their onchain price can be stale or off) | `/coins/markets?vs_currency=usd&ids=solana,usd-coin,tether&price_change_percentage=1h` | All |
| Health checks: GT Score, top 10 wallets' share, can more be minted, can it be frozen. Also what the pet looks like: its animal comes from the name, description and categories, its colour from the logo | `/onchain/networks/solana/tokens/{address}/info` | All |
| Packing (a few wallets sold a real share of the pool) | `/onchain/networks/solana/pools/{pool}/trades`, or `/tokens/{address}/trades` on Analyst | All, better on Analyst. With no key, only the 8 most valuable pets get it. |
| Price chart, and short-term changes for tokens that are the quote side of their pool. When the pet's pool is too young to fill the chart, an older pool of the same token is used, or the listed coin's own history | `/onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}`, and `/coins/{id}/market_chart` with a key | All |
| What is in the wallet, with prices | `/onchain/wallets/{address}/balances` | Analyst |
| How long you have held it (the pet's age), when the Solana RPC cannot tell | `/onchain/networks/solana/wallets/{address}/transfers` | Analyst |
| Crowd (holders growing or leaving) | `/onchain/networks/solana/tokens/{address}/holders_chart` | Analyst |
| Top holders, when token info has no top 10 share | `/onchain/networks/solana/tokens/{address}/top_holders` | Analyst |
| Liquidity in and out: money taken out of and put into the main pool in the last 24 hours, only for PumpSwap and Meteora DAMM v2 pools | `/onchain/networks/solana/pools/{pool}/liquidity_events` | Analyst |
| News (the pet holds a newspaper) | `/news` | Analyst |
| How it was bought: in how many buys and at what average price the wallet bought the coin, next to the price now | `/onchain/wallets/{address}/pnl` | Analyst |
| Market mood: the weather frog in the habitat's sky shows the Fear and Greed index for the whole market | `/global` | All |
| The frog's last 30 days, and its question of the day on a year of the index and a coin's daily prices | `/global/fear_and_greed_chart` and `/coins/{id}/market_chart` | Analyst |
| Tokenized stocks, funds and commodities: which tokens they are, what each one tracks and who issues it. Shown as the "Tokenized stock" chip and the first row of the check-up, and used by the health rules | `/rwas/list` and `/rwas/{id}?tokens=true` for the list that ships with the app (1,433 tokens on Solana, built on 11 Dec 2026 by `scripts/rwa-bundle.mjs`), then `/rwas/issuers/list` and `/rwas/issuers/{id}` once a day for tokens made since | The list: all. The daily refresh: demo and paid |
| The daily month: the same real 30 days of one popular coin for everyone each day, name hidden until the round ends (`GET /api/daily?day=YYYY-MM-DD`) | `/coins/{id}/market_chart?vs_currency=usd&days={n}&interval=daily` | Demo and paid. The first 60 months are bundled, so it works with no key and offline |
| The day's stray: a small coin on Solana that the wallet does not hold, picked by the date (`GET /api/stray`). Its pet and check-up come from the same calls as any pet's | `/coins/megafilter?asset_platform_id=solana&market_cap_usd_min=250000&market_cap_usd_max=5000000&volume_usd_min=100000&order=volume_desc` for the list, then `/coins/{id}` for the chain the picked coin was born on and its Solana address | Analyst. No stray shows without it |

How the calls are made:

- All calls happen on the server in `app/lib/coingecko/`. The key never reaches the browser.
- After the wallet is read, the first pets show after one batched call. Details arrive after, most valuable pets first.
- A refresh runs every 60 seconds and costs 2 batched calls for 20 pets, plus a few calls to check tokens further down the wallet and to renew older details.
- One shared queue spaces the calls out, backs off on a 429, and caches answers.
- Below the Analyst plan, the holder trend and the news are left out and the page says so. Everything else has a stand-in that works on every plan.
- A token CoinGecko does not list (a pool share, a lending receipt, a brand-new token) is counted but never shown as a pet or a ghost.
- A pet's numbers come from the coin's main pool: one that is at least 3 days old when the coin has one, and one where the coin is the base side when that pool is deep enough. So SOL is read from SOL / USDC, not from a new coin's pool that happens to hold a lot of SOL.
- The data is checked before it is believed. A "top pool" that holds more than the token's whole liquidity is ignored, and a bag that looks worth more than its pools is shown as "up to" half of what the pools hold, the most one sale could take out.

The moods, the health score and the verdicts are worked out by this app from that data. They are not CoinGecko's. The rules are in `app/lib/pet/engine/` and written out in `docs/SPEC.md`, section 3. Every screen with data says "Data by CoinGecko API".

Every call in the table was run against the real API and its answer compared with what the code expects, the Analyst ones with an Analyst key. With that key, a wallet with 840 token accounts shows its first pets after about 3 seconds and all 20 check-ups after about 18 seconds.

## How Solana is used

- **Reading the wallet.** Token accounts for both token programs (Token and Token-2022) come straight from a Solana RPC. That also finds the dead tokens that price APIs leave out.
- **Wallet connection.** Wallet Standard, with Mobile Wallet Adapter registered, so it works with desktop wallets and in Chrome on Android. Connecting is only needed to feed, sell or lay to rest.
- **Trim and sell.** The server asks Jupiter's Swap API for a swap into USDC, checks the answer (same tokens and amount, Jupiter called exactly once, no extra signer, the slippage asked for, no fee taken), and test-runs the exact transaction. Before your wallet sees it, the page decodes the transaction itself and checks that it swaps exactly the amount in the quote from your own token account into your own USDC account, and that Jupiter must pay out at least the minimum shown. Then you sign in your own wallet.
- **Feeding.** The sale turned around: $0.50 to $500 of USDC into the pet's token through Jupiter, with the same checks on the server and in the page. Exactly the dollars you picked leave your own USDC account, the tokens arrive in your own token account, at least the minimum shown, and no fee is taken. SOL and stablecoins cannot be bought, and a buy that would move the price by more than 30% is refused. There is no auto-buy and no standing permission.
- **Lay to rest.** Burns a dead token and closes its token account in one transaction, for both token programs. The rent SOL returns to you.
- **Waiting for the result.** After sending, the app asks the network until the transaction is confirmed, failed or expired, and says which.

Burning is final, so the rule is strict. A token is only offered for burning when all of this is true:

- CoinGecko knows the token, and its market call answered for it.
- CoinGecko's data shows it is dead: no pool, or less than $1,000 in its pools and no trades in the last 24 hours.
- What you hold is worth $1 or less, by CoinGecko's price. No pool counts as $0. With no price at all, the token is left alone, unless CoinGecko names no top pool for it and all its pools together hold $1 or less.
- Jupiter, checked live, has no price for it, or shows less than $500 of liquidity and your balance at $1 or less. If Jupiter does not answer, nothing is built.
- On chain it is a plain token in your own account: not SOL, USDC or an NFT, not frozen or paused, no fees held back, nobody else can close it, its mint is not controlled by a program (that rules out most pool shares and lending receipts), and you hold less than 10% of its supply.
- The transaction is test-run on the exact bytes you sign, and it must close every account and return the deposit.

The app only knows what CoinGecko and Jupiter know. A token they do not track is never treated as dead, and the confirm screen lists every name and amount so you can check before you burn. The server never holds a key and never signs.

Not tested yet: signing with a real wallet, and the flow on a real Android phone. Selling, feeding and lay to rest were checked by simulating real transactions against mainnet with a public wallet. A real basket meal has only been simulated: 3 pets at $3.33 each, each buy built, test-run and checked by the page on its own, never signed.

## How it is built

- Next.js and React, plain JavaScript, Tailwind. No database. Care and game state live in the browser. A small history of readings and the purchase dates live in server memory and two cache files.
- The pets are drawn in code as SVG. A pet looks like its coin: the animal or item comes from the token's CoinGecko name, description and categories, the colour comes from its logo, and the rest from the token address. All art is original.

| Folder | What is in it |
|---|---|
| `app/lib/coingecko/` | The CoinGecko client, queue, cache and parsing |
| `app/lib/holdings/` | Reading a wallet |
| `app/lib/pet/engine/` | The rules that turn data into a pet |
| `app/lib/pet/care.js` | Needs and bond |
| `app/lib/school/` | The lessons: every sentence, the question makers and the rules for stars and reviews |
| `app/lib/game/` | Treats, goals, guesses, the shop and what to do next |
| `app/lib/plan/`, `app/lib/run/` | Beat the plan and the walk |
| `app/lib/habitat/` | Builds the habitat in steps and streams it |
| `app/lib/solana/` | Sell, lay to rest, wallet connection, transaction checks |
| `app/components/pet/` | The pet art and animations |
| `app/components/` | The screens |
| `docs/SPEC.md` | The full spec, with the notes on what was checked live |

Not financial advice. Longtails only reads public data. It never moves your tokens unless you sign in your own wallet.
