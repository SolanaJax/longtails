'use client'

import { useEffect, useRef, useState } from 'react'
import { MEALS } from '@/app/components/pet/lib/appetite'
import { PetArt } from '@/app/components/pet/PetArt'
import { buzz, play } from '@/app/lib/sound'

const REACTION_MS = 1500
const STROKE_DISTANCE = 28
const PAT_KEYS = ['Enter', ' ']

// Pats this close together build a combo. Every tenth pat of a combo is a lucky one.
const COMBO_MS = 1200
const LUCKY_EVERY = 10

const isLuckyPat = (count) => count % LUCKY_EVERY === 0

const LUCKY_HEARTS = [
  { left: '8%', delay: '0ms' },
  { left: '24%', delay: '90ms' },
  { left: '40%', delay: '30ms' },
  { left: '56%', delay: '150ms' },
  { left: '72%', delay: '60ms' },
  { left: '86%', delay: '120ms' },
  { left: '32%', delay: '220ms' },
  { left: '64%', delay: '260ms' }
]

// The bigger burst of a lucky pat, on top of the pet's own hearts.
const LuckyBurst = () => (
  <span aria-hidden='true' className='pointer-events-none absolute inset-0 z-10'>
    {LUCKY_HEARTS.map((heart) => (
      <span
        key={heart.left}
        className='animate-rise absolute bottom-1/3 text-2xl leading-none'
        style={{ left: heart.left, animationDelay: heart.delay, color: 'var(--heart)' }}
      >
        ♥
      </span>
    ))}
  </span>
)

const COMBO_CLASS = [
  'animate-combo pointer-events-none absolute right-0 top-0 z-10 rounded-full px-1.5',
  'text-xs font-extrabold tabular-nums'
].join(' ')

// "x7" by the pet while a combo runs.
const ComboBadge = ({ count }) => (
  <span
    key={count}
    aria-hidden='true'
    className={COMBO_CLASS}
    style={{ background: 'var(--accent)', color: 'var(--on-accent)' }}
  >
    x{count}
  </span>
)

// Counts pats that come within COMBO_MS of each other. Each pat plays a note one step higher;
// every tenth is lucky: a bigger burst, a chime, a short buzz, and `onLucky`.
const useCombo = (onLucky) => {
  const last = useRef({ count: 0, at: 0 })
  const timer = useRef(null)
  const [combo, setCombo] = useState({ count: 0, lucky: 0 })

  useEffect(() => () => clearTimeout(timer.current), [])

  const count = () => {
    const now = Date.now()
    const going = now - last.current.at <= COMBO_MS
    const next = going ? last.current.count + 1 : 1
    const lucky = isLuckyPat(next)

    last.current = { count: next, at: now }
    play(lucky ? 'lucky' : 'pat', next - 1)

    if (lucky) {
      buzz()
      onLucky?.()
    }

    setCombo((value) => ({ count: next, lucky: lucky ? value.lucky + 1 : value.lucky }))
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCombo((value) => ({ ...value, count: 0 })), COMBO_MS)
  }

  return { combo, count }
}

// After the eating animation it keeps its "just ate" face a little longer, then goes back to
// how it was.
const LINGER_MS = 1500

// Shows each meal once: from a new key until its animation and the linger are over.
const useMeal = (meal, onMealEnd) => {
  const [doneKey, setDoneKey] = useState(null)
  const known = meal && MEALS[meal.size]
  const key = known ? meal.key : null
  const ms = known ? MEALS[meal.size].timeline.seconds * 1000 + LINGER_MS : 0
  const endRef = useRef(onMealEnd)

  useEffect(() => {
    endRef.current = onMealEnd
  })

  useEffect(() => {
    if (key === null) return

    const timer = setTimeout(() => {
      setDoneKey(key)
      endRef.current?.()
    }, ms)

    return () => clearTimeout(timer)
  }, [key, ms])

  return key !== null && key !== doneKey
    ? meal
    : null
}

/**
 * A living pet. Tap or stroke it and it reacts with hearts.
 * @param {Object} props
 * @param {import('@/app/lib/pet/contract').PetState} props.state
 * @param {number} [props.size] Pixels, 56 to 320. Default 160
 * @param {boolean} [props.sulking] Turns its back on its owner
 * @param {{ size: 'crumb'|'snack'|'meal', key: number|string }|null} [props.meal] Set it after
 *   a feed goes through and it eats: the food flies in, it chomps, then a happy beat. Use
 *   mealSizeOf(usd) from pet/lib/appetite for the size ($1 crumb, $5 snack, $20 meal). Give a
 *   new key (like Date.now()) for every feed; the same key never plays twice. With reduced
 *   motion it shows a still "just ate" face for the same time
 * @param {() => void} [props.onMealEnd] Called when the meal is over and it looks normal again
 * @param {boolean} [props.gift] A wrapped present next to it, for when it pumped and brought
 *   back something (time to take some profit)
 * @param {() => void} [props.onPet] Called once per tap or stroke
 * @param {() => void} [props.onLuckyPat] Called on every tenth pat of a combo (pats less than
 *   1.2 s apart). Only a pet with `onPet` counts combos
 * @param {string|null} [props.wear] A look it wears, passed on to PetArt
 * @param {string} [props.className]
 * @param {boolean} [props.withStyles] Set false when the page renders PetStyles once
 */
export const Pet = ({
  state,
  size = 160,
  sulking = false,
  meal = null,
  onMealEnd,
  gift = false,
  onPet,
  onLuckyPat,
  wear = null,
  className = '',
  withStyles = true
}) => {
  const [reactionKey, setReactionKey] = useState(0)
  const [reacting, setReacting] = useState(false)
  const timer = useRef(null)
  const stroke = useRef(null)
  const eating = useMeal(meal, onMealEnd)
  const { combo, count } = useCombo(onLuckyPat)

  useEffect(() => () => clearTimeout(timer.current), [])

  const keepReacting = () => {
    clearTimeout(timer.current)
    setReacting(true)
    timer.current = setTimeout(() => setReacting(false), REACTION_MS)
  }

  const pat = () => {
    setReactionKey((key) => key + 1)
    keepReacting()
    if (!onPet) return

    count()
    onPet()
  }

  const startStroke = (event) => {
    stroke.current = { x: event.clientX, y: event.clientY, travelled: 0 }
    pat()
  }

  // Stroking keeps the happy face going. It only counts as one pat for the owner.
  const continueStroke = (event) => {
    const last = stroke.current

    if (!last) return

    const travelled = last.travelled + Math.hypot(event.clientX - last.x, event.clientY - last.y)
    const stroked = travelled > STROKE_DISTANCE

    stroke.current = { x: event.clientX, y: event.clientY, travelled: stroked ? 0 : travelled }
    if (stroked) keepReacting()
  }

  const endStroke = () => {
    stroke.current = null
  }

  const onKeyDown = (event) => {
    if (!PAT_KEYS.includes(event.key)) return

    event.preventDefault()
    pat()
  }

  const interactive = typeof onPet === 'function'
  const name = state?.name || state?.symbol || 'your pet'

  return (
    <span
      className={`relative inline-block align-middle leading-none ${ className }`}
      style={{ width: size, height: size, touchAction: 'pan-y', cursor: 'pointer' }}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={interactive ? `Pet ${ name }` : undefined}
      onPointerDown={startStroke}
      onPointerMove={continueStroke}
      onPointerUp={endStroke}
      onPointerLeave={endStroke}
      onPointerCancel={endStroke}
      onKeyDown={interactive ? onKeyDown : undefined}
    >
      <PetArt
        state={state}
        size={size}
        sulking={sulking}
        reacting={reacting}
        reactionKey={reactionKey}
        meal={eating}
        gift={gift}
        wear={wear}
        withStyles={withStyles}
      />
      {combo.lucky > 0 && <LuckyBurst key={combo.lucky} />}
      {combo.count > 1 && <ComboBadge count={combo.count} />}
    </span>
  )
}
