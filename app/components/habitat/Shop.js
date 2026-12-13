'use client'

import { FarmBanner } from '@/app/components/world/FarmBanner'
import { useEffect, useRef, useState } from 'react'
import { flyMany, popText } from '@/app/components/habitat/flight'
import { TreatCounter } from '@/app/components/habitat/TreatCounter'
import { HabitatThing } from '@/app/components/pet/HabitatThing'
import { Sheet } from '@/app/components/sheet/Sheet'
import { TreatIcon } from '@/app/components/sheet/DockIcons'
import { plural } from '@/app/lib/format'
import { NEXT_WORDS } from '@/app/lib/game/words'
import { play } from '@/app/lib/sound'

// The treat shop: things for the habitat, bought with treats and kept for good. A buy flies the
// treats to the thing. Once the last buy has landed the shop closes, so the things drop into the
// habitat, so a second buy right after the first is kept, never lost.

const ART_SIZE = 68

// How long the bought card shows after the last buy lands before the shop closes.
const CLOSE_AFTER_MS = 900

const BUY_WHY = {
  owned: 'Already yours.',
  noTreats: 'Not enough treats yet.',
  unknown: 'That one is not in the shop.'
}

// What each thing does in the habitat, in a few words (HabitatThings plays it).
const THING_LINES = {
  ball: 'Pets nudge it around.',
  flowers: 'Pets stop to smell them.',
  puddle: 'Pets hop in it.',
  mushrooms: 'Pets peek at them.',
  tree: 'It sways. Pets look up.',
  swing: 'It sways. Pets hop by it.',
  campfire: 'It crackles. Pets warm up by it.',
  tent: 'Pets peek inside.',
  slide: 'Pets hop by it.',
  fountain: 'It splashes. Pets love it.',
  treehouse: 'Big enough to climb. Pets hop for joy.',
  rainbow: 'Across the sky, over every pet.',
  balloon: 'It floats over the field. Pets look up.'
}

const CARD_CLASS = 'flex items-center gap-3 rounded-3xl border-2 p-3'

const CARD_STYLE = { borderColor: 'var(--line)', background: 'var(--paper)' }

const ART_CLASS = 'shop-tile grid shrink-0 place-items-center rounded-2xl'

const ART_STYLE = { width: ART_SIZE + 12, height: ART_SIZE + 12, background: 'var(--grass)' }

const NOTE_CLASS = 'whitespace-nowrap text-sm font-extrabold'

const Price = ({ price }) => (
  <span className='inline-flex items-center gap-1 text-sm font-extrabold tabular-nums'>
    <TreatIcon px={2} />
    {price}
  </span>
)

// Every buy asks once first ("Buy the tent for 60 treats?"), so a slip of the thumb never spends
// treats. Treats can't be got back, so an undo would have to give back a thing already placed.
const askLineOf = (item) => `Buy the ${ item.name.toLowerCase() } for ${ item.price } treats?`

// What sits on the right of a card: the Buy button, "Yours", or how many treats to go.
const CardEnd = ({ item, treats, bought, asking, onBuy }) => {
  if (item.owned || bought) {
    return <span className={NOTE_CLASS} style={{ color: 'var(--good)' }}>Yours</span>
  }

  if (!item.canBuy) {
    return (
      <span className={NOTE_CLASS} style={{ color: 'var(--ink-soft)' }}>
        {plural(Math.max(1, item.price - treats), 'more treat')}
      </span>
    )
  }

  if (asking) return null

  return (
    <button type='button' className='toy-button toy-button-primary !min-h-10' onClick={onBuy}>
      Buy
    </button>
  )
}

const BAR_STYLE = { borderColor: 'var(--edge)', background: 'var(--paper-2)' }

// What the treats are saving up for (game.things.saving), with how far along they are: "Saving
// for the treehouse: 144 of 300 treats.", the rules' Next line.
const SavingFor = ({ saving }) => {
  if (!saving) return null

  const share = Math.min(1, saving.have / saving.price)

  return (
    <section
      aria-label='Saving for'
      className='flex items-center gap-3 rounded-3xl border-2 p-3'
      style={{ borderColor: 'var(--accent)', background: 'var(--accent-soft)' }}
    >
      <span className={ART_CLASS} style={ART_STYLE}>
        <HabitatThing thing={saving.key} size={ART_SIZE} />
      </span>
      <span className='flex min-w-0 flex-1 flex-col gap-2'>
        <span className='text-sm font-extrabold leading-snug'>{NEXT_WORDS.thing(saving)}</span>
        <span
          className='block h-3 overflow-hidden rounded-full border-2'
          style={BAR_STYLE}
          role='progressbar'
          aria-valuemin={0}
          aria-valuemax={saving.price}
          aria-valuenow={Math.min(saving.have, saving.price)}
        >
          <span
            className='block h-full'
            style={{ width: `${ share * 100 }%`, background: 'var(--good)' }}
          />
        </span>
      </span>
    </section>
  )
}

const AskRow = ({ item, onYes, onNo }) => (
  <span role='group' aria-label='Sure?' className='flex flex-col gap-2 pt-1'>
    <span className='text-sm font-extrabold'>{askLineOf(item)}</span>
    <span className='flex gap-2'>
      <button type='button' className='toy-button toy-button-primary !min-h-10' onClick={onYes}>
        Buy
      </button>
      <button type='button' className='toy-button !min-h-10' onClick={onNo}>
        Not now
      </button>
    </span>
  </span>
)

const Card = ({ item, treats, bought, why, onBuy }) => {
  const art = useRef(null)
  const [asking, setAsking] = useState(false)

  const yes = () => {
    setAsking(false)
    onBuy(item, art.current)
  }

  return (
    <li className={CARD_CLASS} style={CARD_STYLE}>
      <span
        ref={art}
        className={bought ? `animate-arrive ${ ART_CLASS }` : ART_CLASS}
        style={ART_STYLE}
      >
        <HabitatThing thing={item.key} size={ART_SIZE} />
      </span>
      <span className='flex min-w-0 flex-1 flex-col gap-0.5'>
        <span className='font-display text-lg font-bold leading-tight'>{item.name}</span>
        {THING_LINES[item.key] && (
          <span className='text-sm font-bold leading-snug' style={{ color: 'var(--ink-soft)' }}>
            {THING_LINES[item.key]}
          </span>
        )}
        <span className='flex flex-wrap items-center justify-between gap-x-3 gap-y-1'>
          <Price price={item.price} />
          <CardEnd
            item={item}
            treats={treats}
            bought={bought}
            asking={asking}
            onBuy={() => setAsking(true)}
          />
        </span>
        {asking && !bought && <AskRow item={item} onYes={yes} onNo={() => setAsking(false)} />}
        {why && <span className='text-xs font-bold' style={{ color: 'var(--bad)' }}>{why}</span>}
      </span>
    </li>
  )
}

/**
 * @param {{ game: Object, onClose: () => void, onBought: (keys: string[]) => void }} props
 *   onBought runs once the buys have played, as the shop closes, with the keys in buying order
 */
export const Shop = ({ game, onClose, onBought }) => {
  const counter = useRef(null)
  const boughtKeys = useRef([])
  const flying = useRef(0)
  const closer = useRef(null)
  const [bought, setBought] = useState([])
  const [refused, setRefused] = useState(null)
  const shop = game.things?.shop ?? []

  useEffect(() => () => window.clearTimeout(closer.current), [])

  // Closing by hand right after a buy still drops the things in.
  const close = () => {
    window.clearTimeout(closer.current)
    if (boughtKeys.current.length === 0) return onClose()

    onBought(boughtKeys.current)
  }

  const landed = () => {
    play('reveal')
    flying.current -= 1
    if (flying.current > 0) return

    closer.current = window.setTimeout(() => onBought(boughtKeys.current), CLOSE_AFTER_MS)
  }

  const buy = (item, art) => {
    if (boughtKeys.current.includes(item.key)) return

    const change = game.buyThing(item.key)
    if (!change.ok) {
      play('wrong')
      setRefused({ key: item.key, why: BUY_WHY[change.reason] ?? BUY_WHY.unknown })
      return
    }

    window.clearTimeout(closer.current)
    play('treat')
    flying.current += 1
    boughtKeys.current = [...boughtKeys.current, item.key]
    setRefused(null)
    setBought(boughtKeys.current)
    popText({ at: counter.current, text: `-${ item.price }` })
    flyMany({
      amount: item.price,
      from: counter.current,
      to: art,
      node: counter.current?.querySelector('svg') ?? null,
      onLand: landed
    })
  }

  return (
    <Sheet label='Shop' onClose={close}>
      <div className='farm-panel stall flex flex-col gap-3 pb-5'>
        <FarmBanner title='Shop' place='stall'>
          <HabitatThing thing='flowers' scale={3} />
          <HabitatThing thing='ball' scale={3} />
          <HabitatThing thing='mushrooms' scale={3} />
        </FarmBanner>
        <div className='flex items-center justify-between gap-3'>
          <p className='text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
            Things for the habitat. Yours for good.
          </p>
          <span ref={counter}>
            <TreatCounter treats={game.treats} named />
          </span>
        </div>
        <SavingFor saving={game.things?.saving ?? null} />
        <ul className='flex flex-col gap-2' aria-label='Things'>
          {shop.map((item) => (
            <Card
              key={item.key}
              item={item}
              treats={game.treats}
              bought={bought.includes(item.key)}
              why={refused?.key === item.key ? refused.why : null}
              onBuy={buy}
            />
          ))}
        </ul>
      </div>
    </Sheet>
  )
}
