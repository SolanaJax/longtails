export const COINGECKO_API_URL = 'https://www.coingecko.com/en/api'

const OURS = 'Moods, health and verdicts are our own take, not CoinGecko\'s.'

const CoingeckoLink = () => (
  <a
    href={COINGECKO_API_URL}
    target='_blank'
    rel='noreferrer'
    className='font-extrabold underline underline-offset-2'
    style={{ color: 'var(--ink-soft)' }}
  >
    Data by CoinGecko API
  </a>
)

// Attribution rule: every screen with data credits Coingecko and says the verdicts are ours.
// Sample pets have made-up numbers, so they say that first.
export const Attribution = ({ sample = false, className = '' }) => (
  <p className={`text-xs leading-relaxed ${ className }`} style={{ color: 'var(--muted)' }}>
    {sample && 'Sample pets, made-up numbers. '}
    <CoingeckoLink />
    {`. ${ OURS }`}
  </p>
)
