# Longtails

**Turn a Solana wallet into a farm and learn to read the market from your pets.**

Which coin had a better day? A casual holder can answer by comparing two faces, then check the percentages behind them. The next day, the market gives the pets a new story. Care, lessons and the looks you earn stay in this browser.

[Open Longtails](https://longtails-five.vercel.app/) · [Play without a wallet](https://longtails-five.vercel.app/w/demo) · [See a public wallet](https://longtails-five.vercel.app/w/G5G4hUkfhThtQ99jHjap6anQcfyEpo9R4GSRn4QfdgGc)

## Try it in a minute

1. Choose **See a live example wallet** on [Longtails](https://longtails-five.vercel.app/). Finish or skip the three cards. This public wallet opens in view-only mode.
2. Tap **Bonk** or another pet. Open **Check-up → Show the data**. Look for the CoinGecko call behind each reading. Expand **Health** to see how the points add up.
3. Open **School → Games & review → Beat the plan**. Pick a pet and spend ten pretend dollars over a past month. Compare your average cost per coin with a hen that spends a dollar every third day. Who wins a month is mostly luck.

No account, signature or funds are required for these steps. Progress stays in this browser. Reopen the same address to continue.

**Slow connection?** Open [the sample farm](https://longtails-five.vercel.app/w/demo) for made-up prices. If you start there in a fresh browser, choose **Try one question** to compare two faces. If you’ve already seen the tour, the farm opens directly.

![A selection of pets from a public Solana wallet, with daily price changes](docs/screenshots/judges/habitat.png)

| See the source | Read a week of prices | Play a month |
| --- | --- | --- |
| ![CoinGecko data behind a check-up](docs/screenshots/judges/check-up.png) | ![Find the biggest jump in a week of JUP prices](docs/screenshots/judges/lesson.png) | ![Day 23 of a BONK round comparing two average costs per coin](docs/screenshots/judges/beat-the-plan.png) |

Screenshots show selected pets and recorded data from 12 December 2026. Holdings and readings change. [Data by CoinGecko API](https://www.coingecko.com/en/api/). Longtails calculates the moods, scores and explanations.

## Run locally

Use Node.js 22.13+ on the 22.x line, 24.x or 26+. From the repository root run

```sh
npm ci
npm run dev
```

Open [the sample farm](http://localhost:3000/w/demo). The sample game needs no API key. Live data without a key uses public endpoints with tighter rate limits and less coverage.

For the full data experience, copy [`.env.example`](.env.example) to `.env.local` if you have no local settings yet. Set `COINGECKO_API_KEY` and `COINGECKO_API_PLAN` (`pro` or `demo`). Optionally set `HELIUS_RPC_KEY` and `JUPITER_API_KEY`. Restart the server. Keep keys out of client code and Git.

## How CoinGecko API is used

| Market input | What the player sees |
| --- | --- |
| 24-hour price change | A face to compare with another pet, then the numbers that explain it |
| 24-hour volume compared with a typical day, or with money available for swaps | Energy shows how busy trading is. Very little trading can put a pet to sleep. |
| Market capitalization, GT Score and holder concentration | Health deductions you can trace to the check-up. In the example above, Bonk lost 15 points for size and 10 for GT Score, leaving 75 out of 100. |
| Historical prices and pool candles | Questions about a real week, a walk along a price chart and a playable month |

The server batches requests, shares cached results and streams pets as data arrives. Unknown readings stay unknown. [Full endpoint map and plan coverage](docs/GUIDE.md#how-coingecko-api-is-used).

## How Solana is used

The server reads public balances from Solana RPC for both Token and Token-2022 accounts. Each mint determines which market data to fetch. The wallet’s own holdings become the characters and examples in lessons.

An owner can separately review a swap through Jupiter. Real swaps require a wallet signature. Meal reminders cannot spend automatically. The server simulates transactions and the browser checks them before asking the wallet. Real signing and Android handoff remain unverified. A wallet previously flagged the deployment during testing. Stop if your wallet shows a warning. [Wallet flows and limitations](docs/GUIDE.md#how-solana-is-used).

## Hackathon build

Built for the Long Tail hackathon, Consumer Apps track. The first repository commit on 10 December 2026 includes the wallet habitat and CoinGecko integration. The December build includes 21 lessons, daily questions, practice games, shareable challenges and the wallet-free first round. This is an educational game. Results from a past month cannot predict the next one.

## Verify the build

```sh
npm run lint
node scripts/rules-check.mjs
npm test
npm run build
npx playwright install chromium
node scripts/return-check.mjs
```

The Chromium check starts a local production server on port 3197 with simulated API responses. It covers the first question, slow and empty responses, returning players and restricted browser storage.

[Game and developer guide](docs/GUIDE.md) · [Technical specification](docs/SPEC.md) · [License](LICENSE)
