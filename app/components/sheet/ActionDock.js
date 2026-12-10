'use client'

import { useState } from 'react'
import {
  CheckupIcon,
  GuessIcon,
  MoreIcon,
  PlanIcon,
  ScissorsIcon,
  SunIcon,
  TickIcon,
  TreatIcon,
  WalkIcon
} from '@/app/components/sheet/DockIcons'
import { Food } from '@/app/components/pet/props/Food'

const ICONS = {
  gm: () => <SunIcon />,
  feed: ({ species }) => <Food species={species} size={34} />,
  trim: () => <ScissorsIcon />,
  checkup: () => <CheckupIcon />,
  more: () => <MoreIcon />,
  treat: () => <TreatIcon />,
  walk: () => <WalkIcon />,
  guess: () => <GuessIcon />,
  plan: () => <PlanIcon />
}

// The dock buttons are pixel keys on the same grid pixel as their icons, with a lip below that
// goes away when the key is pressed. A little smaller under 380 wide, so six keys keep a gap.
const KEY_CLASS = [
  'pixel-box relative grid h-11 w-11 place-items-center',
  'min-[380px]:h-12 min-[380px]:w-12'
].join(' ')

const keyLook = ({ wanted, open }) => {
  if (open) {
    return {
      '--px': '3px',
      '--pb-bg': 'var(--accent)',
      '--pb-edge': 'var(--pixel-edge)',
      color: 'var(--on-accent)',
      transform: 'translateY(3px)'
    }
  }

  return {
    '--px': '3px',
    '--pb-bg': wanted ? 'var(--accent-soft)' : 'var(--paper)',
    '--pb-edge': wanted ? 'var(--accent)' : 'var(--pixel-edge)',
    color: 'var(--ink)'
  }
}

// A small mark on a key's corner: "+" for a walk that pays, "!" for a guess result to collect.
const BADGE_CLASS = [
  'pixel-box absolute -right-2 -top-2 z-10 grid min-w-5 place-items-center px-1',
  'text-[11px] font-extrabold leading-4'
].join(' ')

const BADGE_STYLE = {
  '--px': '2px',
  '--pb-bg': 'var(--accent)',
  '--pb-edge': 'var(--pixel-edge)',
  color: 'var(--on-accent)'
}

const Badge = ({ text }) => <span className={BADGE_CLASS} style={BADGE_STYLE}>{text}</span>

// A green tick for a key that is done for today, like gm said or a pet full of treats.
const DONE_CLASS = 'absolute -bottom-2 -right-2 z-10 grid h-5 w-5 place-items-center rounded-full'

const DoneMark = () => (
  <span className={DONE_CLASS} style={{ background: 'var(--good)', color: 'var(--on-accent)' }}>
    <TickIcon px={1} />
  </span>
)

// A still stepped ring around the key the pet wants pressed. It does not blink: the sheet stays
// calm, and the accent is enough.
const KeyRing = () => (
  <span
    aria-hidden='true'
    className='pixel-box pointer-events-none absolute -inset-[9px]'
    style={{ '--pb-bg': 'transparent', '--pb-edge': 'var(--accent)' }}
  />
)

const labelOf = (item) => {
  if (item.wanted) return `${ item.label }, it wants this`
  if (item.done) return `${ item.label }, done for today`

  return item.badge ? `${ item.label } (${ item.badge })` : item.label
}

const keyClassOf = ({ open }) => (open ? KEY_CLASS : `${ KEY_CLASS } pixel-key`)

const Ball = ({ item, open, species, onPress }) => {
  const Art = ICONS[item.key]
  const ringed = item.wanted && !open

  return (
    <li className='flex min-w-0 justify-center'>
      <button
        type='button'
        onClick={(event) => onPress(item, event.currentTarget)}
        aria-pressed={open}
        aria-label={labelOf(item)}
        className='flex min-w-0 flex-col items-center gap-1.5 active:translate-y-[2px]'
        style={item.dim ? { opacity: 0.55 } : undefined}
      >
        <span className={keyClassOf({ open })} style={keyLook({ wanted: ringed, open })}>
          {ringed && <KeyRing />}
          {item.badge && <Badge text={item.badge} />}
          {item.done && <DoneMark />}
          <Art species={species} />
        </span>
        <span
          className='max-w-full text-center text-xs font-extrabold leading-tight'
          style={{ color: ringed ? 'var(--accent)' : 'var(--ink)' }}
        >
          {item.label}
        </span>
      </button>
    </li>
  )
}

// Says why a button does nothing right now. Feeding a sick or full pet keeps a small way
// through, since it is the owner's money and their call.
const WhyLine = ({ why, onAnyway }) => (
  <div
    role='status'
    className='animate-fade flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl px-3 py-2'
    style={{ background: 'var(--paper-2)' }}
  >
    <p className='flex-1 text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>{why.text}</p>
    {why.anyway && (
      <button type='button' className='toy-link text-sm' onClick={onAnyway}>
        Feed anyway
      </button>
    )}
  </div>
)

const HeadRow = ({ title, aside }) => (
  <div className='flex items-center justify-between gap-2'>
    <h3
      className='text-[11px] font-extrabold uppercase tracking-wide'
      style={{ color: 'var(--muted)' }}
    >
      {title}
    </h3>
    {aside}
  </div>
)

/**
 * A row of pixel keys: the free play row (gm, Treat, Walk, Guess, Check-up) or the real money
 * row (Feed, Trim, More). Every key can be tapped. One that makes no sense now says why in one
 * line instead of opening anything. Every key gets an equal column, so six keys fit a 360 wide
 * phone: a long label like "Check-up" breaks at its hyphen there instead of running off the edge.
 * @param {{ items: Object[], open: string|null, species: string|null, title?: string,
 *   aside?: import('react').ReactNode,
 *   onOpen: (key: string, anyway?: boolean, key?: Element) => void, className?: string }}
 *   props items come from dockOf, or have the same shape
 */
export const ActionDock = ({
  items,
  open,
  species,
  title,
  aside,
  onOpen,
  className = 'px-5'
}) => {
  const [why, setWhy] = useState(null)

  const press = (item, element) => {
    if (item.available) {
      setWhy(null)
      onOpen(item.key, false, element)
      return
    }

    setWhy((last) => ({
      key: item.key,
      text: item.why,
      anyway: item.anyway,
      times: (last?.times ?? 0) + 1
    }))
  }

  const anyway = () => {
    onOpen(why.key, true)
    setWhy(null)
  }

  return (
    <div className={`flex flex-col gap-3 ${ className }`}>
      {title && <HeadRow title={title} aside={aside} />}
      <ul
        className='grid items-start gap-1'
        style={{ gridTemplateColumns: `repeat(${ items.length }, minmax(0, 1fr))` }}
        aria-label={title ?? 'Things to do'}
      >
        {items.map((item) => (
          <Ball
            key={item.key}
            item={item}
            open={open === item.key}
            species={species}
            onPress={press}
          />
        ))}
      </ul>
      {why && <WhyLine key={why.times} why={why} onAnyway={anyway} />}
    </div>
  )
}
