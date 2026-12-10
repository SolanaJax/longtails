import Link from 'next/link'
import { Suspense } from 'react'
import { PetArt } from '@/app/components/pet/PetArt'
import { DailyAnswerView, DailyPlay } from '@/app/components/share/DailyPlay'
import { AnswerView, DuelPlay } from '@/app/components/share/DuelPlay'
import { PostcardDoor, VisitDoor } from '@/app/components/share/FriendDoors'
import { ShareCard } from '@/app/components/share/ShareCard'
import { WalletStep } from '@/app/components/share/WalletStep'
import { Attribution } from '@/app/components/shell/Attribution'
import { Frame } from '@/app/components/shell/Frame'
import { HowItWorks } from '@/app/components/start/HowItWorks'
import { SLEEPY_EGG } from '@/app/lib/demo'
import { cardViewOf } from '@/app/lib/share/view'

// A shared moment of the game, from a link like /s/<code>. The code is the whole card, so the
// page needs no wallet and no network, and a broken code gets a plain page, never an error.
//
// The visitor may never have seen the game, so the page is short: the card, what Longtails is,
// the card's own play if it has one, a wallet field and "Connect wallet", and how it works.

// These cards show what CoinGecko's numbers made of a pet, so a sample one says its numbers are
// made up.
const DATA_KINDS = ['habitat', 'ghost']

export const generateMetadata = async ({ params }) => {
  const { code } = await params
  const { meta } = cardViewOf(code)

  return {
    title: meta.title,
    description: meta.description,
    robots: { index: false },
    openGraph: { title: meta.title, description: meta.description, type: 'website' },
    twitter: { card: 'summary_large_image', title: meta.title, description: meta.description }
  }
}

const MAIN_CLASS = 'toy-button toy-button-primary w-full !py-3 text-xl'

// The main button for a kind with a play of its own: the friend's month, the friend's daily
// month, letting a visiting pet in, collecting a postcard. An answer shows both rounds. A habitat
// card with a shown wallet gets view.main, that wallet's pets. Every other card has none: the
// wallet field under it is the way in.
const MAIN_ACTIONS = {
  duel: (view) => <DuelPlay card={view.card} />,
  answer: (view) => <AnswerView card={view.card} />,
  daily: (view) => <DailyPlay card={view.card} />,
  dailyAnswer: (view) => <DailyAnswerView card={view.card} />,
  visit: (view) => <VisitDoor code={view.code} />,
  thanks: (view) => <PostcardDoor code={view.code} />
}

const MainAction = ({ view }) => {
  const action = view.ok && MAIN_ACTIONS[view.card.kind]
  if (action) return action(view)
  if (!view.main) return null

  return <Link href={view.main.href} className={MAIN_CLASS}>{view.main.label}</Link>
}

// The kinds whose action is a purple button. An answer shows rounds with no button, and a
// thanks card has its button only for the friend it was sent to, which only the browser knows.
const BUTTON_KINDS = ['duel', 'daily', 'visit']

const hasMainButton = (view) => {
  if (!view.ok) return false

  return BUTTON_KINDS.includes(view.card.kind) || Boolean(view.main)
}

const Broken = ({ view }) => (
  <div className='toy-card flex flex-col items-center gap-2 p-6 text-center'>
    <PetArt state={SLEEPY_EGG} size={128} withStyles={false} />
    <h1 className='font-display text-3xl font-bold'>{view.title}</h1>
    <p className='font-bold' style={{ color: 'var(--ink-soft)' }}>{view.line}</p>
  </div>
)

const WhatItIs = ({ view }) => (
  <section className='flex flex-col gap-3'>
    <h2 className='font-display text-balance text-2xl font-bold leading-tight sm:text-3xl'>
      Your coins are little pets now. Look after them.
    </h2>
    <p className='text-lg' style={{ color: 'var(--ink-soft)' }}>
      Feed them, check on them, and learn to invest on the way. Free, nothing to sign.
    </p>
    <div className='flex flex-col gap-4 pt-1'>
      <MainAction view={view} />
      <WalletStep quiet={hasMainButton(view)} />
    </div>
  </section>
)

const ShareFromParams = async ({ params }) => {
  const { code } = await params
  const view = cardViewOf(code)
  const showsData = view.ok && DATA_KINDS.includes(view.card.kind)
  const isSample = showsData && Boolean(view.card.pet?.sample)

  return (
    <div className='mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-6'>
      {view.ok ? <ShareCard view={view} /> : <Broken view={view} />}
      <WhatItIs view={view} />
      <HowItWorks />
      <Attribution sample={isSample} className='px-1' />
    </div>
  )
}

const Waiting = () => (
  <p className='p-6 text-center text-sm font-bold'>Opening the card…</p>
)

export default function Page({ params }) {
  return (
    <Frame credit={false} wallet={false}>
      <Suspense fallback={<Waiting />}>
        <ShareFromParams params={params} />
      </Suspense>
    </Frame>
  )
}
