import { Suspense } from 'react'
import { Habitat } from '@/app/components/habitat/Habitat'
import { LoadFailed } from '@/app/components/habitat/LoadFailed'
import { LoadingScene } from '@/app/components/habitat/LoadingScene'
import { Frame } from '@/app/components/shell/Frame'
import { DEMO_WALLET } from '@/app/lib/demo'
import { POPULAR_WALLET } from '@/app/lib/popular'
import { isSolanaAddress, shortAddress } from '@/app/lib/solana/address'

const BAD_ADDRESS = 'That does not look like a Solana wallet address. Check it and try again.'

// Shown before the page knows if this is a wallet, the sample or the popular coins.
const FIRST_NOTE = 'Asking CoinGecko for prices. Pets show up as soon as the first numbers land.'

// The two habitats that are nobody's wallet: the made-up sample, and the popular coins with
// pretend bags and live prices, which runs on the real clock like a wallet does.
const TITLES = {
  [DEMO_WALLET]: 'Sample habitat · Longtails',
  [POPULAR_WALLET]: 'Popular coins · Longtails'
}

export const generateMetadata = async ({ params }) => {
  const { address } = await params

  return { title: TITLES[address] ?? `Pets of ${ shortAddress(address) } · Longtails` }
}

const HabitatFromParams = async ({ params }) => {
  const { address } = await params
  const demo = address === DEMO_WALLET
  const popular = address === POPULAR_WALLET

  if (!demo && !popular && !isSolanaAddress(address)) {
    return <LoadFailed message={BAD_ADDRESS} />
  }

  return <Habitat key={address} wallet={address} demo={demo} />
}

export default function Page({ params }) {
  return (
    <Frame credit={false} sound>
      <Suspense fallback={<LoadingScene note={FIRST_NOTE} />}>
        <HabitatFromParams params={params} />
      </Suspense>
    </Frame>
  )
}
