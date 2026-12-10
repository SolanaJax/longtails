import { Suspense } from 'react'
import { LoadFailed } from '@/app/components/habitat/LoadFailed'
import { LoadingScene } from '@/app/components/habitat/LoadingScene'
import { Frame } from '@/app/components/shell/Frame'
import { TokenView } from '@/app/components/token/TokenView'
import { isUnlistedCard } from '@/app/lib/care/book'
import { tokenViewOf } from '@/app/lib/habitat/summary'
import { planOf } from '@/app/lib/coingecko'
import { isSolanaAddress } from '@/app/lib/solana/address'
import { PREVIEW_WAIT_MS, cardWithin } from '@/app/t/[address]/quick'

const BAD_TOKEN = 'That does not look like a Solana token address. Check it and try again.'
const PAGE_WAIT_MS = 6_000

export const generateMetadata = async ({ params }) => {
  const { address } = await params
  if (!isSolanaAddress(address)) return { title: 'Token not found · Longtails' }

  const card = await cardWithin(address, PREVIEW_WAIT_MS)
  if (!card) return { title: 'A token as a pet · Longtails' }
  if (isUnlistedCard(card)) return { title: 'A token CoinGecko does not know · Longtails' }

  const { name, symbol, headline } = card.state
  const title = `${ name } (${ symbol }) as a pet · Longtails`

  return {
    title,
    description: headline,
    openGraph: { title, description: headline, type: 'website' },
    twitter: { card: 'summary_large_image', title, description: headline }
  }
}

const TokenFromParams = async ({ params }) => {
  const { address } = await params
  if (!isSolanaAddress(address)) return <LoadFailed message={BAD_TOKEN} />

  const card = await cardWithin(address, PAGE_WAIT_MS)
  const initial = card
    ? tokenViewOf({ plan: planOf(), phase: 'quick', card, now: card.state.updatedAt })
    : null

  return <TokenView key={address} address={address} initial={initial} />
}

export default function Page({ params }) {
  return (
    <Frame credit={false}>
      <Suspense fallback={<LoadingScene title='Hatching this pet' note='Asking CoinGecko…' />}>
        <TokenFromParams params={params} />
      </Suspense>
    </Frame>
  )
}
