// Builds the bundled list of tokenized stocks, funds and commodities on Solana that the app
// starts from (app/lib/coingecko/rwa-tokens.json), from the live API.
//
//   node --import ./scripts/data-alias.mjs scripts/rwa-bundle.mjs
//
// Needs COINGECKO_API_KEY in the environment: the keyless plan cannot ask for these. It makes
// one call per real asset, about 2,000 in all, which takes a few minutes on Analyst.
import { writeFile } from 'node:fs/promises'
import { loadRwaBundle } from '@/app/lib/coingecko/rwa'

const FILE = new URL('../app/lib/coingecko/rwa-tokens.json', import.meta.url)

// Sorted by issuer, then asset, then mint, so a rebuild only changes the lines that changed.
const sortKeyOf = ([mint, row]) => [row.issuer ?? '', row.name ?? '', mint].join('\n')

const byKey = (a, b) => (sortKeyOf(a) < sortKeyOf(b) ? -1 : 1)

const lineOf = ([mint, row]) => `    ${ JSON.stringify(mint) }: ${ JSON.stringify(row) }`

const textOf = ({ fetchedAt, tokens }) => {
  const lines = Object.entries(tokens).sort(byKey).map(lineOf)

  return [
    '{',
    `  "fetchedAt": ${ JSON.stringify(fetchedAt) },`,
    '  "tokens": {',
    lines.join(',\n'),
    '  }',
    '}',
    ''
  ].join('\n')
}

const main = async () => {
  const bundle = await loadRwaBundle()
  const count = Object.keys(bundle.tokens).length

  if (bundle.answered < bundle.assets) {
    console.error(`Only ${ bundle.answered } of ${ bundle.assets } assets answered. Not saved.`)
    process.exit(1)
  }

  await writeFile(FILE, textOf(bundle))
  console.log(`Saved ${ count } tokens of ${ bundle.assets } assets, fetched ${ bundle.fetchedAt }`)
}

main()
