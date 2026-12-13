'use client'

import { useEffect, useRef, useState } from 'react'
import { TreatCounter, sendTreats } from '@/app/components/habitat/TreatCounter'
import { WeekCard } from '@/app/components/habitat/WeekCard'
import { Pet } from '@/app/components/pet/Pet'
import { JarIcon, TreatIcon } from '@/app/components/sheet/DockIcons'
import { GuessArrow } from '@/app/components/sheet/GuessArrow'
import { Sheet } from '@/app/components/sheet/Sheet'
import { moodChangeText, moodTrendOf } from '@/app/components/sheet/playWords'
import { topSharePetOf } from '@/app/components/shell/sharePets'
import { play } from '@/app/lib/sound'
import { tourOf } from '@/app/lib/school/path'

// The welcome back card: the news since the last visit (a pet got worse, a coin stopped
// trading), up to three mood changes as pet faces, the guess results to collect,
// the meals due, and the treat jar if one waits. It stays open while a meal is fed, and closing
// it collects every result still waiting, so nothing on it is lost.

const FACE_SIZE = 64

// A mood change is told by the two faces, so they are drawn bigger, and without the thermometer
// a sick pet has in its mouth, which would hide the mood.
const MOOD_FACE_SIZE = 88

const Face = ({ state, mood, wear, size = FACE_SIZE }) => (
  <Pet
    state={{ ...state, mood, conditions: [], appetite: null }}
    size={size}
    wear={wear}
  />
)

const ROW_CLASS = 'flex items-center gap-2 rounded-2xl border-2 px-2 py-1'

const Row = ({ children, label }) => (
  <li
    className={ROW_CLASS}
    aria-label={label}
    style={{ borderColor: 'var(--line)', background: 'var(--paper)' }}
  >
    {children}
  </li>
)

// Green for a better mood, red for a worse one.
const TREND_COLOURS = { better: 'var(--good)', worse: 'var(--bad)', same: 'var(--muted)' }

const Arrow = ({ trend }) => (
  <span
    aria-hidden='true'
    className='shrink-0 text-2xl font-black'
    style={{ color: TREND_COLOURS[trend] }}
  >
    →
  </span>
)

const MoodRow = ({ change, pet, wear }) => {
  const text = moodChangeText({ symbol: pet.state.symbol, from: change.from, to: change.to })
  const trend = moodTrendOf(change)

  return (
    <Row label={text}>
      <Face state={pet.state} mood={change.from} wear={wear} size={MOOD_FACE_SIZE} />
      <Arrow trend={trend} />
      <Face state={pet.state} mood={change.to} wear={wear} size={MOOD_FACE_SIZE} />
      <span className='ml-1 min-w-0 text-sm font-extrabold'>{text}</span>
    </Row>
  )
}

// News about a pet since the last visit: one ready line from the rules, beside its face now.
const NEWS_COLOURS = {
  ghost: 'var(--bad)',
  worse: 'var(--bad)',
  hatched: 'var(--good)',
  awake: 'var(--good)',
  better: 'var(--good)'
}

const NewsRow = ({ item, pet, wear }) => (
  <Row label={item.line}>
    <Face state={pet.state} mood={pet.state.mood} wear={wear} />
    <span
      className='min-w-0 flex-1 text-sm font-extrabold'
      style={{ color: NEWS_COLOURS[item.kind] ?? 'var(--ink)' }}
    >
      {item.line}
    </span>
  </Row>
)

const Collected = () => (
  <span className='shrink-0 text-sm font-extrabold' style={{ color: 'var(--good)' }}>Got it</span>
)

const GuessRow = ({ guess, pet, wear, waiting, onCollect }) => (
  <Row label={guess.line}>
    <Face state={pet.state} mood={pet.state.mood} wear={wear} />
    <GuessArrow choice={guess.outcome} />
    <span className='flex min-w-0 flex-1 flex-col'>
      <span className='text-xs font-extrabold' style={{ color: 'var(--muted)' }}>
        {pet.state.symbol}
      </span>
      <span
        className='text-sm font-extrabold'
        style={{ color: guess.right ? 'var(--good)' : 'var(--ink)' }}
      >
        {guess.line}
      </span>
    </span>
    {waiting
      ? (
        <button
          type='button'
          className='toy-button toy-button-primary shrink-0'
          onClick={(event) => onCollect(guess.mint, event.currentTarget)}
        >
          {guess.treats > 0 ? <><TreatIcon px={2} /> +{guess.treats}</> : 'OK'}
        </button>
      )
      : <Collected />}
  </Row>
)

// The jar opens right here, in the card: one popup at a time.
const JarRow = ({ gift, ready, opened, onOpen }) => (
  <Row label='Treat jar'>
    <span className={`grid h-14 w-14 place-items-center ${ opened ? 'animate-arrive' : '' }`}>
      <JarIcon px={4} state={ready ? 'ready' : 'open'} />
    </span>
    <span className='flex-1 text-sm font-extrabold'>
      {opened ? `Jar opened: +${ opened } treats` : jarTextOf({ gift, ready })}
    </span>
    {ready && (
      <button
        type='button'
        className='toy-button toy-button-primary animate-nudge shrink-0'
        onClick={(event) => onOpen(event.currentTarget)}
      >
        Open the jar
      </button>
    )}
  </Row>
)

const jarTextOf = ({ gift, ready }) => (ready ? `Treat jar: ${ gift.treats } treats` : 'Jar opened')

// A planned meal that is due, with the way to it. The card waits while the meal is fed and is
// back after, with the rest still on it.
const MealRow = ({ pet, wear, onFeed }) => {
  const text = `Meal time for ${ pet.state.symbol }`

  return (
    <Row label={text}>
      <Face state={pet.state} mood={pet.state.mood} wear={wear} />
      <span className='min-w-0 flex-1 text-sm font-extrabold'>{text}</span>
      <button
        type='button'
        className='toy-button shrink-0'
        onClick={() => onFeed(pet.state.address)}
      >
        Go to meal
      </button>
    </Row>
  )
}

const byMintOf = (pets) => new Map(pets.map((pet) => [pet.state.address, pet]))

/**
 * Whether the welcome back has only its quiet line to say (a day or more away, nothing
 * changed): then it is not shown at all (QuietWelcome). A week in review still opens the sheet.
 * @param {Object|null} welcome game.welcome
 */
export const isQuietWelcome = (welcome) => {
  return Boolean(welcome?.quiet) && !welcome.week && !welcome.returning
}

// A short way back in, even on quiet days. A completed path offers a practice round.
export const returnLessonOf = (school) => {
  return tourOf(school.path).find((lesson) => !lesson.done) ?? school.practice
}

/**
 * The quiet welcome has nothing to tell, so it shows nothing and closes itself.
 * @param {{ onClose: () => void }} props
 */
export const QuietWelcome = ({ onClose }) => {
  useEffect(() => {
    onClose()

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return null
}

/**
 * @param {{ game: Object, pets: Object[], onFeed: (mint: string) => void,
 *   onLesson: (key: string) => void, onWeekTest: () => void }} props pets are the habitat's
 *   live pets. onLesson opens the week's lesson once the card is closed, onWeekTest the week test.
 */
export const Welcome = ({ game, pets, onFeed, onLesson, onWeekTest }) => {
  const { welcome } = game
  const resume = welcome.returning ? returnLessonOf(game.school) : null
  const [jarTreats, setJarTreats] = useState(null)
  const counter = useRef(null)
  const due = game.meals?.due ?? []
  const hasMealDue = (pet) => due.includes(pet.state.address)
  const meals = pets.filter(hasMealDue).slice(0, 2)
  const byMint = byMintOf(pets)
  const wearOf = (mint) => game.pets[mint]?.wear ?? null
  const hasPet = (item) => byMint.has(item.mint)
  const news = (welcome.news ?? []).filter(hasPet)
  const moods = welcome.moods.filter(hasPet).slice(0, 3)
  const guesses = welcome.guesses.filter(hasPet)

  // The opened jar stays in the card, with what it gave, after the rules let go of the gift.
  const showsJar = Boolean(welcome.gift) || jarTreats !== null

  const openJar = (button) => {
    const change = game.openGift()
    if (!change.ok) return

    play('reveal')
    setJarTreats(change.treats)
    sendTreats({ amount: change.treats, from: button })
  }

  const collect = (mint, button) => {
    const change = game.collectGuess(mint)
    if (!change.ok) return

    play(change.right ? 'right' : 'wrong')
    sendTreats({ amount: change.treats, from: button })
  }

  const isWaiting = (guess) => Boolean(game.pets[guess.mint]?.result)
  const waiting = guesses.filter(isWaiting)

  // One tap for every result that waits. The treats fly together from the button.
  const collectAll = (button) => {
    const change = game.collectAll()
    if (!change.ok) return

    play(change.right > 0 ? 'right' : 'wrong')
    sendTreats({ amount: change.treats, from: button })
  }

  // Closing collects whatever still waits, so nothing is left behind. The card is gone by the
  // time they fly, so they start where its counter was and land on the header's.
  const close = () => {
    const from = counter.current?.getBoundingClientRect() ?? null
    const change = game.closeWelcome()
    if (!(change?.collected > 0)) return

    play(change.right > 0 ? 'right' : 'wrong')
    window.setTimeout(() => sendTreats({ amount: change.treats, from }), 0)
  }

  // One popup at a time: the card closes before the lesson opens.
  const goToLesson = (key) => {
    close()
    onLesson(key)
  }

  const goToWeekTest = () => {
    close()
    onWeekTest()
  }

  return (
    <Sheet label='Welcome back' onClose={close}>
      <div className='flex flex-col gap-4 px-5 pb-6 pt-1'>
        <div className='flex items-center justify-between gap-3'>
          <h2 className='font-display text-3xl font-bold'>Welcome back</h2>
          <span ref={counter} className='inline-flex'>
            <TreatCounter treats={game.treats} />
          </span>
        </div>
        {resume && (
          <div className='flex flex-col gap-2'>
            <p>Your progress is here. Start with one short round.</p>
            <button
              type='button'
              className='toy-button toy-button-primary'
              onClick={() => goToLesson(resume.key)}
            >
              {resume.done === false ? 'Learn' : 'Practice'} · {resume.title}
            </button>
          </div>
        )}
        {welcome.week && (
          <WeekCard
            week={welcome.week}
            path={game.school.path}
            onLesson={goToLesson}
            onTest={goToWeekTest}
            pet={topSharePetOf(game, pets.map((pet) => pet.state))}
          />
        )}
        {news.length > 0 && (
          <ul className='flex flex-col gap-2' aria-label='News'>
            {news.map((item) => (
              <NewsRow
                key={item.mint}
                item={item}
                pet={byMint.get(item.mint)}
                wear={wearOf(item.mint)}
              />
            ))}
          </ul>
        )}
        {moods.length > 0 && (
          <ul className='flex flex-col gap-2' aria-label='What changed'>
            {moods.map((change) => (
              <MoodRow
                key={change.mint}
                change={change}
                pet={byMint.get(change.mint)}
                wear={wearOf(change.mint)}
              />
            ))}
          </ul>
        )}
        {meals.length > 0 && (
          <ul className='flex flex-col gap-2' aria-label='Meals due'>
            {meals.map((pet) => (
              <MealRow
                key={pet.state.address}
                pet={pet}
                wear={wearOf(pet.state.address)}
                onFeed={onFeed}
              />
            ))}
          </ul>
        )}
        {waiting.length > 1 && (
          <button
            type='button'
            className='toy-button toy-button-primary self-start'
            onClick={(event) => collectAll(event.currentTarget)}
          >
            Collect all {waiting.length}
          </button>
        )}
        {(guesses.length > 0 || showsJar) && (
          <ul className='flex flex-col gap-2' aria-label='To collect'>
            {guesses.map((guess) => (
              <GuessRow
                key={guess.mint}
                guess={guess}
                pet={byMint.get(guess.mint)}
                wear={wearOf(guess.mint)}
                waiting={isWaiting(guess)}
                onCollect={collect}
              />
            ))}
            {showsJar && (
              <JarRow
                gift={welcome.gift}
                ready={game.gift.ready}
                opened={jarTreats}
                onOpen={openJar}
              />
            )}
          </ul>
        )}
        <button
          type='button'
          className='toy-button toy-button-primary self-stretch'
          onClick={close}
        >
          Let&apos;s play
        </button>
      </div>
    </Sheet>
  )
}
