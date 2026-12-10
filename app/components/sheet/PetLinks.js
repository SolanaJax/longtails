// In the order they show. A row whose `id` is missing is left out.
const LINK_ROWS = [
  {
    label: 'CoinGecko',
    idOf: (card) => card.coinId,
    hrefOf: (id) => `https://www.coingecko.com/en/coins/${ id }`
  },
  {
    label: 'GeckoTerminal pool',
    idOf: (card) => card.pool,
    hrefOf: (id) => `https://www.geckoterminal.com/solana/pools/${ id }`
  },
  {
    label: 'Solscan',
    idOf: (card) => card.state.address,
    hrefOf: (id) => `https://solscan.io/token/${ id }`
  }
]

const hasId = (link) => Boolean(link.id)

const linksOf = ({ card, demo }) => {
  if (demo) return []

  return LINK_ROWS
    .map((row) => ({ id: row.idOf(card), row }))
    .filter(hasId)
    .map(({ id, row }) => ({ href: row.hrefOf(id), label: row.label }))
}

export const PetLinks = ({ card, demo }) => {
  const links = linksOf({ card, demo })
  if (links.length === 0) return null

  return (
    <section
      className='flex flex-wrap items-center gap-x-4 gap-y-2 px-5 text-sm'
      aria-label='Links'
    >
      <span className='font-bold' style={{ color: 'var(--ink-soft)' }}>See it on</span>
      {links.map((link) => (
        <a key={link.href} href={link.href} target='_blank' rel='noreferrer' className='toy-link'>
          {link.label}
        </a>
      ))}
    </section>
  )
}
