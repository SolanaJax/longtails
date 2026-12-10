import { Suspense } from 'react'
import { PopWindow } from '@/app/components/popout/PopWindow'
import { DEMO_WALLET } from '@/app/lib/demo'
import { isSolanaAddress } from '@/app/lib/solana/address'

const Waking = () => (
  <p className='p-4 text-center text-sm font-bold'>Waking the pets up…</p>
)

export const metadata = {
  title: 'Longtails pop-out',
  robots: { index: false }
}

const PopFromParams = async ({ params }) => {
  const { address } = await params
  const demo = address === DEMO_WALLET

  if (!demo && !isSolanaAddress(address)) {
    return <p className='p-4 text-sm font-bold'>That is not a wallet address.</p>
  }

  return <PopWindow wallet={address} demo={demo} />
}

export default function Page({ params }) {
  return (
    <main className='flex h-dvh flex-col' style={{ background: 'var(--bg)' }}>
      <Suspense fallback={<Waking />}>
        <PopFromParams params={params} />
      </Suspense>
    </main>
  )
}
