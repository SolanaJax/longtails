'use client'

import { Ground } from '@/app/components/habitat/Ground'
import { Sky, skyBackground } from '@/app/components/habitat/Sky'
import { Pet } from '@/app/components/pet/Pet'
import { LevelSparks, LevelUp } from '@/app/components/sheet/LevelUp'
import { PixelArt } from '@/app/components/world/PixelArt'
import { pixelVars, tightSizeOf } from '@/app/components/world/pixels'
import { appetiteLevelOf, isGhost, skyOf } from '@/app/lib/attention'
import { formatDuration } from '@/app/lib/format'
import { moodLabelOf } from '@/app/lib/pet/engine/mood'
import {
  APPETITE_WORDS,
  STAGE_WORDS,
  TOKENIZED_WORD,
  TOKENIZED_WORDS
} from '@/app/lib/words'

// The hero's grid pixel. A pet at 7 fills the whole scene and looks blocky; a step or two
// smaller leaves room for the world around it.
const HERO_PX = 5

// Grid pixels of sky above the ground line, and how far the pet stands up into it.
const SKY_ROWS = 22
const PET_INTO_SKY = 18
const GRASS_BELOW = 3

const HEARTS = [
  { left: '30%', delay: '0ms' },
  { left: '44%', delay: '120ms' },
  { left: '58%', delay: '60ms' },
  { left: '68%', delay: '200ms' },
  { left: '38%', delay: '260ms' }
]

const HEART_ROWS = [
  '.kk.kk.',
  'kwrkrrk',
  'krrrrrk',
  '.krrrk.',
  '..krk..',
  '...k...'
]

const HEART_LEGEND = { k: 'var(--edge)', r: 'var(--heart)', w: 'var(--paper)' }

const Chip = ({ children, tone = 'var(--paper)' }) => (
  <span className='chip border-2' style={{ background: tone, borderColor: 'var(--edge)' }}>
    {children}
  </span>
)

const Heart = () => <PixelArt rows={HEART_ROWS} legend={HEART_LEGEND} px={HERO_PX} />

// Hearts that float up when a need is answered. Keyed by `cheer`, so each answer plays it again.
const Burst = ({ cheer }) => {
  if (cheer === 0) return null

  return (
    <span key={cheer} aria-hidden='true' className='pointer-events-none absolute inset-0 z-10'>
      {HEARTS.map((heart) => (
        <span
          key={heart.left}
          className='animate-pixel-rise absolute bottom-16'
          style={{ left: heart.left, animationDelay: heart.delay }}
        >
          <Heart />
        </span>
      ))}
    </span>
  )
}

const isHeldPet = ({ state }) => Boolean(state.holding) && !isGhost(state)

// The popular coins' bags (holding.pretend, or the sheet's `pretend`) were never bought, so they
// have no real hold time.
const isPretendBag = ({ state, pretend }) => pretend || state.holding.pretend === true

const heldFor = ({ state, now }) => {
  const { acquiredAt } = state.holding

  return `Held for ${ formatDuration(Math.max(0, now - acquiredAt)) }.`
}

// How sure the pet's age is, first match wins. Tells people the stage may still change.
const AGE_ROWS = [
  { text: () => null, isMatch: (facts) => !isHeldPet(facts) },
  { text: () => 'A pretend bag, so its age is made up.', isMatch: isPretendBag },
  {
    text: heldFor,
    isMatch: ({ state, now }) => Number.isFinite(state.holding.acquiredAt) && Number.isFinite(now)
  },
  {
    text: () => 'Still checking how long it has been in your care, so its age may change.',
    isMatch: ({ ageStatus }) => ageStatus === 'loading'
  },
  {
    text: () => 'Not sure when you got it, so its age is a best guess.',
    isMatch: ({ ageStatus }) => ageStatus === 'unknown'
  },
  { text: () => null, isMatch: () => true }
]

// The line on how sure the pet's age is, or null. Exported for a sheet that shows it further
// down (PetHero's `withAge`).
export const ageText = (facts) => AGE_ROWS.find((row) => row.isMatch(facts)).text(facts)

// Two identical animations take turns, so each new cheer restarts the hop without remounting
// the pet (which would cut its own tap reaction short).
const hopStyle = (cheer) => {
  if (cheer === 0) return undefined

  return { animationName: cheer % 2 ? 'hop-a' : 'hop-b' }
}

// Only a sick pet's appetite shows: a price move never reads as hungry or stuffed.
const APPETITE_TONES = {
  sick: 'var(--watch-soft)'
}

const AppetiteChip = ({ state }) => {
  const level = appetiteLevelOf(state)
  const tone = APPETITE_TONES[level]
  if (!tone) return null

  return <Chip tone={tone}>{APPETITE_WORDS[level]}</Chip>
}

// A tokenized stock, fund or commodity says so next to its name: it is a different kind of
// thing to hold than a coin.
const TokenizedChip = ({ state }) => {
  if (state.backing !== 'tokenized') return null

  return <Chip>{TOKENIZED_WORDS[state.rwa?.type] ?? TOKENIZED_WORD}</Chip>
}

/**
 * The big pet on its patch of grass, then its name, chips and one headline line. `meal` plays
 * the eating animation once per new key, see Pet. `wear` is the look it has on, `levelUp` a
 * level-up moment (then `onLevelUpDone`), and `petRef` is where a treat flies to. `under` goes
 * right under the name and chips: the free play keys. `headline` stands in for the pet's own
 * headline, which would give a waiting check-up question away ('' for none at all). `pretend`:
 * the bag is the popular coins' pretend one. `withAge` false leaves the age line out, for a sheet
 * that shows it further down (ageText).
 */
export const PetHero = ({
  state,
  sulking,
  onPet,
  ageStatus = null,
  now = null,
  cheer = 0,
  meal = null,
  onMealEnd,
  gift = false,
  wear = null,
  onLuckyPat,
  levelUp = null,
  headline = null,
  onLevelUpDone,
  petRef,
  under = null,
  pretend = false,
  withAge = true
}) => {
  const ghost = isGhost(state)
  const sky = ghost ? 'cloudy' : skyOf([state])
  const age = withAge ? ageText({ state, ageStatus, now, pretend }) : null
  const line = headline ?? state.headline

  return (
    <div id='pet-hero' className='scroll-mt-16'>
      <div
        className='relative overflow-hidden'
        style={{ ...pixelVars(HERO_PX), background: skyBackground(sky) }}
      >
        <Sky kind={sky} px={HERO_PX} />
        <div style={{ height: HERO_PX * SKY_ROWS }} />
        <Ground
          grave={ghost}
          px={HERO_PX}
          className='flex justify-center'
          style={{ paddingBottom: HERO_PX * GRASS_BELOW }}
        >
          <span
            ref={petRef}
            className='hop inline-block'
            style={{ ...hopStyle(cheer), marginTop: -HERO_PX * PET_INTO_SKY }}
          >
            <span className={levelUp ? 'animate-level-hop flex' : 'flex'}>
              <Pet
                state={state}
                size={tightSizeOf(HERO_PX)}
                sulking={sulking}
                onPet={onPet}
                meal={meal}
                onMealEnd={onMealEnd}
                gift={gift}
                wear={wear}
                onLuckyPat={onLuckyPat}
                withStyles={false}
              />
            </span>
          </span>
        </Ground>
        <Burst cheer={cheer} />
        {levelUp && <LevelSparks key={levelUp.key} />}
      </div>
      <div className='relative flex flex-col gap-2 px-5 pt-4'>
        {levelUp && <LevelUp key={levelUp.key} levelUp={levelUp} onDone={onLevelUpDone} />}
        <div className='flex flex-wrap items-center gap-2'>
          <h2 className='font-display mr-1 text-3xl font-bold leading-tight'>{state.name}</h2>
          {state.symbol !== state.name && <Chip>{state.symbol}</Chip>}
          <TokenizedChip state={state} />
          <Chip tone='var(--accent-soft)'>{STAGE_WORDS[state.stage]}</Chip>
          {!ghost && <Chip>{moodLabelOf(state)}</Chip>}
          <AppetiteChip state={state} />
          {sulking && <Chip tone='var(--watch-soft)'>Sulking</Chip>}
        </div>
        {under}
        {line && <p className='text-base font-bold leading-snug'>{line}</p>}
        {age && (
          <p className='text-xs font-bold' style={{ color: 'var(--muted)' }}>
            {age}
          </p>
        )}
      </div>
    </div>
  )
}
