'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { CupIcon } from '@/app/components/sheet/DockIcons'
import { panelOf } from '@/app/components/sheet/panelOf'
import { MoodJar, jarRowsOf } from '@/app/components/mood/MoodJar'
import { MoodSheet } from '@/app/components/mood/MoodSheet'
import { useMood } from '@/app/components/mood/useMood'
import { BadgeNote } from '@/app/components/habitat/BadgeNote'
import {
  DailyStrip,
  JarReveal,
  goalsDoneOf
} from '@/app/components/habitat/DailyStrip'
import { DoneNote } from '@/app/components/habitat/DoneNote'
import { Graveyard } from '@/app/components/habitat/Graveyard'
import { Pen, PenList } from '@/app/components/habitat/Pen'
import { FarmJar, Ranch } from '@/app/components/habitat/FarmScene'
import { lifeOf } from '@/app/components/habitat/ranch'
import { SkyRoom, ThingField } from '@/app/components/habitat/HabitatThings'
import {
  BowlRow,
  HabitatHeader,
  headerCountsOf
} from '@/app/components/habitat/HabitatHeader'
import { LoadFailed } from '@/app/components/habitat/LoadFailed'
import { LoadingScene } from '@/app/components/habitat/LoadingScene'
import { isConfirmed, noteOf, runNoteOf } from '@/app/components/habitat/noteOf'
import { PetSpot } from '@/app/components/habitat/PetSpot'
import { PlayBar, SampleClock } from '@/app/components/habitat/PlayBar'
import { Postcards } from '@/app/components/habitat/Postcards'
import { pickBubbles } from '@/app/components/habitat/bubbles'
import {
  checkupWordsOf,
  distinctWordsOf,
  isCheckupWaiting,
  waitingStateOf
} from '@/app/components/habitat/checkupWaits'
import {
  emptyWordsOf,
  isStillChecking,
  noteLinesOf
} from '@/app/components/habitat/scanNotes'
import { Shop } from '@/app/components/habitat/Shop'
import { useBoughtToday, useShopSeen, useWonThings } from '@/app/components/habitat/shopMemory'
import { Intro, useIntro } from '@/app/components/habitat/Intro'
import { useFirstVisit } from '@/app/components/habitat/useFirstVisit'
import { useShown } from '@/app/components/habitat/useShown'
import { useStray } from '@/app/components/habitat/useStray'
import { useSoundWhen } from '@/app/components/shell/useSoundWhen'
import { useGhostDetail, withGhostDetails } from '@/app/components/habitat/useGhostDetail'
import { useHabitat } from '@/app/components/habitat/useHabitat'
import { StraySpot } from '@/app/components/habitat/Stray'
import { VisitorSpot } from '@/app/components/habitat/Visitor'
import { FriendMoment, useFriendMoment } from '@/app/components/habitat/FriendMoments'
import { NoDataList } from '@/app/components/habitat/NoDataList'

import { QuietWelcome, Welcome, isQuietWelcome } from '@/app/components/habitat/Welcome'
import { eatsOf } from '@/app/components/sheet/actions'
import { Sheet } from '@/app/components/sheet/Sheet'
import { WalkOverlay } from '@/app/components/sheet/WalkOverlay'
import { useTabTitle } from '@/app/components/habitat/useTabTitle'
import { Pet } from '@/app/components/pet/Pet'
import { Attribution } from '@/app/components/shell/Attribution'
import { replaceUrl } from '@/app/components/shell/useBackClose'
import { PixelFrame } from '@/app/components/world/PixelFrame'
import { gridPixelOf } from '@/app/components/world/pixels'
import { InstallHint } from '@/app/components/shell/InstallHint'
import { ShareButton, ShareOpen } from '@/app/components/shell/ShareButton'
import { shareLookOf, topPetStateOf, topSharePetOf } from '@/app/components/shell/sharePets'
import { nextDailyTimeOf } from '@/app/components/school/dailyWords'
import { FlameMoments, showFlameMoment, useFlameWaiting } from '@/app/components/school/FlameMoment'
import { skyOf } from '@/app/lib/attention'
import { basketPetsOf } from '@/app/lib/basket/basket'
import { quizCoinOf } from '@/app/lib/mood/quiz'
import { isCalling, stateOf } from '@/app/lib/care/book'
import { SaveNotice } from '@/app/components/shell/SaveNotice'
import { useLivePets } from '@/app/lib/care/useLivePets'
import { SLEEPY_EGG } from '@/app/lib/pet/sleepyEgg'
import { DAY } from '@/app/lib/format'
import { useGame } from '@/app/lib/game'
import { utcDayOf } from '@/app/lib/pet/care'
import { isPopularWallet } from '@/app/lib/popular'
import { habitatCardOf } from '@/app/lib/share/build'
import { useWallet } from '@/app/lib/solana/wallet'

// Grid pixels of open sky above the field, so the sun, clouds and rain have room of their own.
// A phone gets less, so the pets start higher up.
const SKY_ROWS = 24
const PHONE_SKY_ROWS = 12

const POPULAR_LOADING = 'Asking CoinGecko for the live prices of popular coins. Pets show up as ' +
  'soon as their numbers are in.'

const BadgeShelf = panelOf(() => import('@/app/components/share/BadgeShelf')
  .then((mod) => mod.BadgeShelf), { inside: true })

const Achievements = ({ badges, fresh, onClose }) => {
  const title = (
    <h2 className='trophy-title font-display'>
      <CupIcon />
      Achievements
    </h2>
  )

  return createPortal(
    <Sheet label='Achievements' wide tools={title} onClose={onClose}>
      <BadgeShelf badges={badges} fresh={fresh} />
    </Sheet>,
    document.body
  )
}

const School = panelOf(() => import('@/app/components/school/School').then((mod) => mod.School))
const BasketSheet = panelOf(() => import('@/app/components/basket/BasketSheet')
  .then((mod) => mod.BasketSheet))

const LayToRest = panelOf(() => import('@/app/components/flows/LayToRest')
  .then((mod) => mod.LayToRest))

const PetQuiz = panelOf(() => import('@/app/components/school/PetQuiz')
  .then((mod) => mod.PetQuiz))

const PetDetails = panelOf(() => import('@/app/components/sheet/PetDetails')
  .then((mod) => mod.PetDetails), { inside: true })

const FarmDock = ({ children }) => {
  const dock = useRef(null)

  useEffect(() => {
    const root = document.documentElement
    const node = dock.current
    const panel = node.parentElement
    const measure = () => {
      root.style.setProperty('--dock-height', `${ node.offsetHeight }px`)
      panel.style.setProperty('--panel-height', `${ panel.offsetHeight }px`)
    }

    const observer = new ResizeObserver(measure)
    observer.observe(node, { box: 'border-box' })
    observer.observe(panel, { box: 'border-box' })
    measure()

    return () => {
      observer.disconnect()
      root.style.removeProperty('--dock-height')
    }
  }, [])

  return <div ref={dock} className='farm-dock'>{children}</div>
}

const WIDE_QUERY = '(min-width: 640px)'

const subscribeWide = (listener) => {
  const query = window.matchMedia(WIDE_QUERY)
  query.addEventListener('change', listener)

  return () => query.removeEventListener('change', listener)
}

const useWide = () => useSyncExternalStore(
  subscribeWide,
  () => window.matchMedia(WIDE_QUERY).matches,
  () => false
)

const petUrlOf = (mint) => {
  const url = new URL(window.location.href)
  if (mint) url.searchParams.set('pet', mint)
  else url.searchParams.delete('pet')

  return url
}

// The sheet is linkable: ?pet=<mint> opens it on load. After that the open pet lives here and
// the address only follows it. The sheet's own history entry (useBackClose) makes Back close it.
const usePetParam = () => {
  const search = useSearchParams()
  const [openMint, setOpenMint] = useState(() => search.get('pet'))

  useEffect(() => {
    const url = petUrlOf(openMint)
    if (url.href !== window.location.href) replaceUrl(url)
  }, [openMint])

  const open = useCallback((mint) => setOpenMint(mint), [])
  const close = useCallback(() => setOpenMint(null), [])

  return { openMint, open, close }
}

// What a pet's bubble says about free play, see PetSpot. `asksPlan`: game.planAsk is this pet.
const playNewsOf = (pet, asksPlan) => {
  if (pet?.result) return 'guess'
  if (pet?.levelUp) return 'level'
  if (asksPlan) return 'plan'
  if (pet?.quiz?.asking) return 'quiz'

  return null
}

// Tickers that more than one pet here shares.
const twinSymbolsOf = (pets) => {
  const symbols = pets.map((pet) => pet.state.symbol)
  const isTwin = (symbol, index) => symbols.indexOf(symbol) !== index

  return new Set(symbols.filter(isTwin))
}

// The next daily month as a named promise in the TOMORROW list: "Daily month 10 comes at 01:00,
// the same real month for everyone." It comes on the next real day, in the sample too, where
// "Skip to tomorrow" does not bring it, so the line says when.
const dailyPromiseOf = (daily) => {
  if (!daily?.open || !Number.isInteger(daily.number)) return null

  const time = nextDailyTimeOf(daily.day)

  return `Daily month ${ daily.number + 1 } comes at ${ time }, the same real month for everyone.`
}

// The Next button's share step holds a card without a pet (game/next.js shareStep): a month or
// a week test card shows the pet with the most bond. A badge card has no pet.
const shareStepCardOf = (card, pet) => {
  if (!card) return null
  if (card.kind === 'badge') return card

  return pet ? { ...card, pet } : null
}

const canWalk = (pet) => pet.state.stage !== 'ghost' && pet.state.stage !== 'egg'

// A bubble's tap opens exactly what it said. Other bubbles open the sheet, where the ask leads.
const BUBBLE_ACTS = {
  quiz: 'quiz',
  walk: 'walk',
  guess: 'guess',
  meal: 'feed',
  plan: 'planAsk'
}

const hasNeed = (pet, kind) => pet.care.needs.some((need) => need.kind === kind)

// The pet a daily goal starts with, when the Next button is not already on it. Care: the pet
// whose question is asked for today (the one with "Quiz me?"), else one with a question of its
// own, else one that wants a check-up.
const GOAL_PETS = {
  care: ({ pets, game }) => {
    const isAsking = (pet) => pet.state.address === game.askingPet
    const asks = (pet) => Boolean(game.pets[pet.state.address]?.quiz?.open)
    const wantsCheckup = (pet) => hasNeed(pet, 'checkup')

    return pets.find(isAsking) ?? pets.find(asks) ?? pets.find(wantsCheckup)
  },
  guess: ({ pets, game }) => {
    const guessable = (pet) => {
      const fun = game.pets[pet.state.address]

      return Boolean(fun?.canGuess || fun?.result)
    }

    return pets.find(guessable)
  }
}

const Notes = ({ habitat, demo, madeUp, counting }) => {
  const notes = noteLinesOf(habitat, counting, madeUp)

  return (
    <div className='flex flex-col gap-1 text-xs' style={{ color: 'var(--muted)' }}>
      {notes.map((note) => <p key={note}>{note}</p>)}
      {!counting && <NoDataList rows={habitat.noData ?? []} />}
      <Attribution sample={demo} />
    </div>
  )
}

const EmptyField = ({ habitat, ghosts, wallet }) => {
  const words = emptyWordsOf({ habitat, ghosts })

  return (
    <div className='toy-card mx-auto flex max-w-md flex-col items-center gap-2 p-4 text-center'>
      <Pet state={SLEEPY_EGG} size={110} />
      <p className='font-display text-xl font-bold'>{words.title}</p>
      <p className='max-w-sm text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>
        {words.text}
      </p>
      {words.kind === 'nobody' && (
        <p className='text-sm font-bold'>
          Pasted a token address by mistake?
          {' '}
          <Link href={`/t/${ wallet }`} className='toy-link'>See that token as a pet</Link>
        </p>
      )}
    </div>
  )
}

export const Habitat = ({ wallet, demo = false }) => {
  const {
    habitat,
    now,
    realNow,
    sampleDay,
    error,
    loading,
    startedAt,
    loadedAt,
    refresh,
    refreshFresh
  } = useHabitat(wallet, { demo })

  const { account } = useWallet()
  const wide = useWide()
  const { openMint, open, close } = usePetParam()
  const [flow, setFlow] = useState(null)
  const [done, setDone] = useState(null)
  const [opening, setOpening] = useState(false)
  const restedResults = useRef([])

  const sentCards = useMemo(() => {
    return habitat ? [...habitat.pets, ...habitat.ghosts] : []
  }, [habitat])

  const openCard = sentCards.find((card) => card.state.address === openMint)
  const {
    details: ghostDetails,
    failed: ghostDetailFailed,
    retry: retryGhostDetail
  } = useGhostDetail(openCard)

  const cards = useMemo(() => withGhostDetails(sentCards, ghostDetails), [sentCards, ghostDetails])
  const { live, answer, meals, bowlUsd } = useLivePets(demo ? 'demo' : wallet, cards, now, {
    bowlUsd: habitat?.totals?.bowlUsd ?? null,
    bowlSince: demo ? -Infinity : habitat?.updatedAt ?? -Infinity
  })

  const scope = demo ? 'demo' : wallet

  // The market mood's question takes the wallet's pets in turn by day (SOL with none).
  const moodCoin = quizCoinOf(live, realNow)
  const realDay = realNow === null ? null : utcDayOf(realNow)
  const mood = useMood(habitat ? moodCoin.coinId : null, realDay)
  const moodQuiz = mood?.quiz?.coinId === moodCoin.coinId
  const states = useMemo(() => live.map(stateOf), [live])
  const game = useGame(scope, states, {
    frogAsks: moodQuiz, onMilestone: showFlameMoment, receivedAt: loadedAt
  })

  // The day's stray is asked for once the wallet's own pets are here.
  const stray = useStray(game.ready && live.length > 0 ? realDay : null)
  const firstVisit = useFirstVisit(scope)
  const intro = useIntro()
  const shown = useShown(scope, game)
  const shopSeen = useShopSeen(scope, game.things?.shop)
  const bought = useBoughtToday(scope, now === null ? null : Math.floor(now / DAY))
  const won = useWonThings(scope, game.ready ? game.things?.owned ?? [] : [])
  const [start, setStart] = useState(null)
  const trophy = useRef(null)
  const [achievements, setAchievements] = useState(null)
  const [school, setSchool] = useState(null)
  const [walk, setWalk] = useState(null)
  const [quiz, setQuiz] = useState(null)
  const [shop, setShop] = useState(false)
  const [basketOpen, setBasketOpen] = useState(false)
  const [moodOpen, setMoodOpen] = useState(false)
  const [penOpen, setPenOpen] = useState(false)
  const [dropped, setDropped] = useState(null)
  const [countedFor, setCountedFor] = useState(null)
  const [sharing, setSharing] = useState(null)
  const [walkedIn, setWalkedIn] = useState(null)
  const flameWaits = useFlameWaiting()
  const friendMoment = useFriendMoment({ game, scope })

  const openShop = () => {
    shopSeen.markSeen()
    setShop(true)
  }

  // A thing won away from the shop drops in with its sparkle once nothing covers the habitat:
  // the sundial as the school closes, the mailbox (postcards from friends) as the page opens.
  const arrivedKey = school ? '' : won.arrived.join()
  const [landedKey, setLandedKey] = useState('')

  if (arrivedKey && arrivedKey !== landedKey) {
    setLandedKey(arrivedKey)
    setDropped(arrivedKey.split(','))
  }

  useEffect(() => {
    if (!landedKey) return

    const keys = landedKey.split(',')
    bought.markBought(keys)
    won.markShown(keys)

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landedKey])

  const closeSchool = () => setSchool(null)

  // The egg hatches: one sound as the pets first show.
  useSoundWhen(Boolean(habitat), 'hatch')
  useTabTitle(live.filter(isCalling).length)

  if (!habitat && error) return <LoadFailed message={error} onRetry={refresh} />
  if (!habitat) {
    return <LoadingScene offerSample note={isPopularWallet(wallet) ? POPULAR_LOADING : undefined} />
  }

  const isOwner = !demo && account?.address === wallet
  const pets = live.slice(0, habitat.pets.length)
  const ghosts = live.slice(habitat.pets.length)
  const sky = skyOf(pets.map(stateOf))
  const opened = live.find((pet) => pet.state.address === openMint) ?? null
  const petSize = wide ? 128 : 100
  const px = gridPixelOf(petSize)

  // The weather frog stands in the sky, so a phone's short sky grows to fit its jar.
  const baseSkyRows = wide ? SKY_ROWS : PHONE_SKY_ROWS
  const skyRows = mood ? Math.max(baseSkyRows, jarRowsOf(px)) : baseSkyRows

  const ghostCount = habitat.ghostsTotal ?? ghosts.length

  // Tokens still being checked can still turn into pets, ghosts or pen coins, so those counts
  // say "counting" until the checks are done. Once done for this wallet the numbers stay, as a
  // later refresh that checks a few tokens again would make them blink.
  const checking = isStillChecking(habitat)
  if (!checking && countedFor !== wallet) setCountedFor(wallet)

  const stillChecking = checking && countedFor !== wallet

  const owned = game.ready ? game.things?.owned ?? [] : []

  // Someone who never played here gets no "Welcome back": nothing happened while they were away.
  // In the sample, "Next day" counts as being away.
  const away = !firstVisit || sampleDay > 1 || game.welcome?.returning
  const welcomeWaits = Boolean(game.welcome) && away
  const busyElsewhere = Boolean(
    opened || flow || school || achievements || walk || quiz || shop || basketOpen ||
    moodOpen || penOpen || sharing
  )

  // The intro comes before every other moment, once the pets it explains are on screen.
  const showIntro = intro.waits && pets.length > 0 && !busyElsewhere
  const quietWelcome = welcomeWaits && isQuietWelcome(game.welcome)
  const showWelcome = welcomeWaits && !quietWelcome && !busyElsewhere && !showIntro
  const wearOf = (mint) => game.pets[mint]?.wear ?? null
  const petOf = (mint) => live.find((pet) => pet.state.address === mint) ?? null
  const stateOfPet = (mint) => petOf(mint)?.state ?? null

  const step = game.ready ? game.next : null
  const mealsDue = new Set(game.meals?.due ?? [])
  const waitLines = distinctWordsOf(pets.map((pet) => checkupWordsOf({ game, pet, now })))
  const checkupWords = new Map(pets.map((pet, index) => [pet.state.address, waitLines[index]]))

  // The plan ask leads to the pet's plan section, which a pet that does not eat has not got.
  const asksPlan = (state) => game.planAsk?.mint === state.address && eatsOf(state)

  const bubblePets = pets.map((pet) => ({
    ...pet,
    news: playNewsOf(game.pets[pet.state.address], asksPlan(pet.state)),
    mealDue: mealsDue.has(pet.state.address),
    checkupWords: checkupWords.get(pet.state.address),
    checkupAnswered: game.pets?.[pet.state.address]?.checkup?.answeredToday === true,
    poolsTold: step?.about === pet.state.address
  }))

  // While its check-up question waits, a pet's picture, label and "need a look" line say
  // nothing of what is wrong.
  const checkupOpen = (mint) => isCheckupWaiting(game, mint)
  const spotStateOf = (state) => {
    const words = checkupWords.get(state.address)

    return words ? waitingStateOf(state, words) : state
  }

  // The pet a Next step names, as the habitat shows it.
  const nextFaceOf = (mint) => {
    const state = stateOfPet(mint)

    return state ? { state: spotStateOf(state), wear: wearOf(mint) } : null
  }

  // The header and the pop-out pet show the same veil: checkupWords is the vague line.
  const headerPets = pets.map((pet) => ({
    ...pet,
    checkupOpen: checkupOpen(pet.state.address),
    checkupAnswered: game.pets?.[pet.state.address]?.checkup?.answeredToday === true,
    checkupWords: checkupWords.get(pet.state.address)
  }))

  // "Share my pets": a pasted wallet may choose to show its address in the share sheet. The
  // sample and the popular coins are nobody's wallet, so they never offer it.
  const petStates = pets.map((pet) => pet.state)
  const lookOfState = (state) => shareLookOf(game, state.address)
  const isOpenCheckup = (state) => checkupOpen(state.address)
  const isCheckedToday = (state) => game.pets?.[state.address]?.checkup?.answeredToday === true
  const shareWallet = demo || isPopularWallet(wallet) ? null : wallet

  // The card counts what the header prints, from the same place (headerCountsOf). The address
  // goes on it only when the player picks that in the share sheet (ShareButton's `wallet`).
  const habitatCard = habitatCardOf([...petStates, ...ghosts.map((ghost) => ghost.state)], {
    lookOf: lookOfState,
    waiting: petStates.filter(isOpenCheckup).map((state) => state.address),
    answered: petStates.filter(isCheckedToday).map((state) => state.address),
    counts: headerCountsOf({ pets: headerPets, habitat, ghostCount }),
    popular: isPopularWallet(wallet)
  })

  const topPet = topSharePetOf(game, petStates)

  // The Basket key shows once a pet here can eat, or while a basket is kept.
  const canBasketHere = basketPetsOf(petStates).length > 0 || Boolean(game.meals?.basket)

  const spots = pickBubbles(bubblePets, { nextMint: step?.mint ?? null })

  const spotOf = (mint) => spots.get(mint) ?? { bubble: null, dot: false }
  const twins = twinSymbolsOf(pets)
  const quiet = !busyElsewhere && !showWelcome && !opening && !showIntro

  // One moment at a time: a flame first, then a friend's visit or postcard, then badges.
  const showFriend = friendMoment.showIf(quiet && !flameWaits)
  const visitWaits = friendMoment.moment?.kind === 'visit'

  const visitorShows = game.ready && !visitWaits && Boolean(game.visitor?.pet)

  // Never a coin the wallet holds: that one is a pet here already.
  const strayHeld = pets.some((pet) => pet.state.address === stray?.mint)
  const strayShows = game.ready && Boolean(stray) && !strayHeld

  const closeFriendMoment = () => {
    if (visitWaits) setWalkedIn(friendMoment.moment.visitor.code)
    friendMoment.seen()
  }

  // The daily month's promise goes in the "All done for today" card only.
  const showItem = (item) => {
    if (item.kind === 'thing' && shown.isShown('treats')) return false
    if (item.kind === 'jar' && game.gift?.packed && shown.isShown('goals')) return false

    return true
  }

  const tomorrowLines = game.ready
    ? (game.tomorrow ?? []).filter(showItem).map((item) => item.line)
    : []

  const tomorrow = game.ready
    ? [...tomorrowLines, dailyPromiseOf(game.daily)].filter(Boolean)
    : []

  // "Add to Home screen" waits for a first reward and a second day: the sample's, or a second
  // day with a goal done.
  const flameDays = game.ready ? game.flame?.days ?? 0 : 0
  const secondDay = game.sample ? game.sample.day >= 2 : flameDays >= 2
  const installTime = flameDays >= 1 && secondDay

  // Opens a pet's sheet, with `act` already up: its quiz, the guess, the feed panel...
  const openWith = (mint, act = null) => {
    setStart(act ? { mint, act } : null)
    open(mint)
  }

  // A walk opens on its own, never over a sheet. Its bond plays in the sheet afterwards.
  const startWalk = (mint) => {
    if (!mint) return

    close()
    setStart(null)
    setWalk({ mint })
  }

  const walked = (change) => {
    const mint = walk?.mint
    setWalk(null)
    if (!mint || !change?.ok) return

    setStart({ mint, act: 'walked', change })
    open(mint)
  }

  // The pet quiz opens on its own too, never over the pet's sheet.
  const startQuiz = (mint) => {
    if (!game.pets[mint]) return

    close()
    setStart(null)
    setQuiz({ mint })
  }

  // A level up from the quiz plays in the pet's sheet, the same way as after a walk.
  const quizzed = (change) => {
    const mint = quiz?.mint
    setQuiz(null)
    if (!mint || !change?.ok || !(change.levelAfter > change.levelBefore)) return

    setStart({ mint, act: 'walked', change })
    open(mint)
  }

  // From the header: a pet whose check-up waits opens on its check-up, wherever it sits.
  const openFromHeader = (mint) => openWith(mint, checkupOpen(mint) ? 'checkup' : null)

  const openPet = (mint) => {
    const act = BUBBLE_ACTS[spotOf(mint).bubble?.art] ?? null
    if (act === 'walk') return startWalk(mint)
    if (act === 'quiz') return startQuiz(mint)

    openWith(mint, act)
  }

  const startGoal = (goal) => {
    if (goal === 'learn') return setSchool({ kind: 'lesson' })

    const careNext = goal === 'care' && step?.kind === 'petQuiz'
    const onNext = (step?.kind === goal || careNext) && step.mint
    const mint = onNext ? step.mint : GOAL_PETS[goal]?.({ pets, game })?.state.address
    if (!mint) return
    if (goal === 'care' && game.pets[mint]?.quiz?.open) return startQuiz(mint)

    openWith(mint, goal === 'care' ? 'checkup' : goal)
  }

  // What one tap on the Next button does, by what it leads to.
  const STEP_ACTS = {
    petQuiz: (next) => startQuiz(next.mint),
    lesson: (next) => setSchool({ kind: 'lesson', key: next.key ?? undefined, about: next.about }),
    quiz: () => setSchool({ kind: 'quiz' }),
    weekTest: () => setSchool({ kind: 'weekTest' }),
    practice: (next) => setSchool({ kind: 'practice', key: next.key, about: next.about }),
    treat: (next) => openWith(next.mint, 'treat'),
    guess: (next) => openWith(next.mint, 'guess'),
    collect: (next) => (next.key === 'jar' ? setOpening(true) : openWith(next.mint, 'guess')),
    walk: (next) => startWalk(next.mint),
    plan: (next) => setSchool({ kind: 'plan', mint: next.mint }),
    daily: () => setSchool({ kind: 'daily' }),
    thing: () => {
      game.seeShop()
      openShop()
    },
    checkup: (next) => openWith(next.mint, 'checkup'),
    ladder: () => {
      game.seeLadder()
      setSchool({ kind: 'ladder' })
    },
    meal: (next) => openWith(next.mint, 'feed'),
    basket: () => setBasketOpen(true),
    frog: () => setMoodOpen(true),
    share: (next) => {
      game.seeShare(next.key)

      const card = shareStepCardOf(next.card, topPet)
      if (card) setSharing(card)
    }
  }

  const goNext = (next) => {
    const act = STEP_ACTS[next.kind]
    if (act) return act(next)
    if (next.mint) openWith(next.mint)
  }

  const closePet = () => {
    setStart(null)
    close()
  }

  const layToRest = (mint) => {
    close()
    restedResults.current = []
    setFlow({ mints: mint ? [mint] : null })
  }

  const showNote = (note, result) => {
    if (note) setDone(note)
    if (isConfirmed(result)) refreshFresh()
  }

  const sold = (result) => showNote(noteOf('sold', result), result)

  // The bought tokens and the lower bowl show up on the next load.
  const fed = () => {
    if (!demo) refreshFresh()
  }

  // A lay to rest run can send several transactions, and its one note covers all of them.
  const rested = (result) => {
    game.countRested?.(result)
    restedResults.current = [...restedResults.current, result]
    showNote(runNoteOf(restedResults.current), result)
  }

  const openAchievements = () => setAchievements(game.newBadges.map((badge) => badge.key))
  const closeAchievements = () => {
    setAchievements(null)
    requestAnimationFrame(() => trophy.current?.focus())
  }

  const bowl = <BowlRow wallet={wallet} demo={demo} pets={headerPets} bowlUsd={bowlUsd} />

  return (
    <div className='farm-page'>
      <div className='farm-layout'>
        <aside className='farm-hud'>
          <HabitatHeader
            wallet={wallet}
            demo={demo}
            habitat={habitat}
            pets={headerPets}
            ghosts={ghosts}
            ghostCount={ghostCount}
            counting={stillChecking}
            loading={loading}
            startedAt={startedAt}
            error={error}
            now={now}
            onOpen={openFromHeader}
            titleAside={game.ready && <SampleClock sample={game.sample} />}
            share={(
              <ShareButton card={habitatCard} wallet={shareWallet} label='Share' small />
            )}
          />
          <SaveNotice scope={scope} />
          <FarmDock>
            {step && (
              <DailyStrip
                game={game}
                shown={shown}
                step={step}
                tomorrow={step.kind === 'done' ? tomorrow : tomorrowLines}
                faceOf={nextFaceOf}
                moodValue={mood?.value ?? null}
                onGo={goNext}
                onStart={startGoal}
                onOpenJar={() => setOpening(true)}
                onShop={openShop}
                onLater={game.laterStep ? () => game.laterStep() : null}
              >
                <Postcards game={game} pet={topPetStateOf(game, petStates)} />
              </DailyStrip>
            )}
            <div className='wallet-tools'>
              <PlayBar
                game={game}
                shown={shown}
                onSchool={() => setSchool({ kind: 'path' })}
                trophy={trophy}
                onAchievements={openAchievements}
                onBasket={canBasketHere ? () => setBasketOpen(true) : null}
                shopNew={shopSeen.hasNew}
                onShop={openShop}
              />
              {bowl}
            </div>
          </FarmDock>
          <DoneNote note={done} onClose={() => setDone(null)} />
          {quietWelcome && <QuietWelcome onClose={game.closeWelcome} />}
        </aside>
        <PixelFrame className='field-rim' px={px}>
          <Ranch
            sky={sky}
            mood={mood?.value}
            waiting={game.goals?.learn === false}
            onSchool={game.ready ? () => setSchool({ kind: 'path' }) : null}
            skyline={(
              <>
                <SkyRoom
                  owned={owned}
                  px={px}
                  rows={skyRows}
                  fresh={dropped}
                  newToday={bought.newToday}
                />
                {mood && <MoodJar value={mood.value} px={px} onOpen={() => setMoodOpen(true)} />}
                {game.ready && <FarmJar game={game} px={px} onOpen={() => setOpening(true)} />}
              </>
            )}
          >
            {pets.length === 0
              ? <EmptyField habitat={habitat} ghosts={ghosts.length} wallet={wallet} />
              : (
                <ThingField
                  owned={owned}
                  px={px}
                  fresh={dropped}
                  newToday={bought.newToday}
                  paused={!quiet}
                  gift={game.gift?.ready}
                >
                  {pets.map((pet) => (
                    <PetSpot
                      key={pet.state.address}
                      card={pet.card}
                      state={spotStateOf(pet.state)}
                      life={lifeOf(pet.state, Boolean(pet.care.needs.length))}
                      size={petSize}
                      px={px}
                      wear={wearOf(pet.state.address)}
                      bubble={spotOf(pet.state.address).bubble}
                      dot={spotOf(pet.state.address).dot}
                      planned={Boolean(game.meals?.plans?.[pet.state.address])}
                      twin={twins.has(pet.state.symbol)}
                      onOpen={openPet}
                    />
                  ))}
                  {visitorShows && (
                    <VisitorSpot
                      visitor={game.visitor}
                      size={petSize}
                      now={now}
                      walkIn={Boolean(walkedIn) && walkedIn === game.visitor?.code}
                    />
                  )}
                  {strayShows && <StraySpot stray={stray} size={petSize} game={game} />}
                </ThingField>
              )}
          </Ranch>
          <Pen
            pen={habitat.pen ?? []}
            total={habitat.totals?.cantSell}
            px={px}
            counting={stillChecking}
            onOpen={() => setPenOpen(true)}
          />
          <Graveyard
            ghosts={ghosts}
            px={px}
            total={ghostCount}
            counting={stillChecking}
            isOwner={isOwner}
            demo={demo}
            onOpen={open}
            onLayToRest={() => layToRest(null)}
          />
        </PixelFrame>
      </div>
      <Notes
        habitat={habitat}
        demo={demo}
        madeUp={demo || isPopularWallet(wallet)}
        counting={stillChecking}
      />
      {pets.length > 0 && installTime && <InstallHint />}
      {opened && (
        <Sheet label={opened.state.name} onClose={closePet} split>
          <PetDetails
            card={opened.card}
            state={opened.state}
            care={opened.care}
            onAnswer={(kind) => answer(opened.state.address, kind)}
            now={now}
            demo={demo}
            plan={habitat.plan}
            trade={{ isOwner, demo, pretend: isPopularWallet(wallet) }}
            onLayToRest={layToRest}
            onSold={sold}
            onFed={fed}
            mealRecord={opened.meals}
            meals={meals}
            bowlUsd={bowlUsd}
            detailFailed={ghostDetailFailed}
            onRetryDetail={() => retryGhostDetail(opened.state.address)}
            game={game}
            start={start?.mint === opened.state.address ? start : null}
            onSchool={setSchool}
            findState={stateOfPet}
            wallet={shareWallet}
          />
        </Sheet>
      )}
      {showIntro && (
        <Intro
          demo={demo}
          states={petStates.map(spotStateOf)}
          firstPet={demo && firstVisit && game.askingPet ? stateOfPet(game.askingPet) : null}
          onDone={intro.done}
          onPlay={() => {
            intro.done()
            startQuiz(game.askingPet)
          }}
        />
      )}
      {showWelcome && (
        <Welcome
          game={game}
          pets={live}
          onFeed={(mint) => openWith(mint, 'feed')}
          onLesson={(key) => setSchool({ kind: 'lesson', key })}
          onWeekTest={() => setSchool({ kind: 'weekTest' })}
        />
      )}
      {penOpen && (
        <PenList
          pen={habitat.pen ?? []}
          total={habitat.totals?.cantSell}
          counting={stillChecking}
          onClose={() => setPenOpen(false)}
        />
      )}
      {opening && <JarReveal game={game} onDone={() => setOpening(false)} />}
      {achievements && game.ready && (
        <Achievements
          badges={game.badges}
          fresh={achievements}
          onClose={closeAchievements}
        />
      )}
      {school && game.ready && (
        <School
          game={game}
          pets={pets}
          demo={demo}
          scope={scope}
          ghosts={ghostCount}
          coins={pets.length + (habitat.totals?.smallTokens ?? 0) + ghostCount}
          pen={habitat.pen ?? []}
          entry={school}
          onClose={closeSchool}
        />
      )}
      {walk && petOf(walk.mint) && (
        <WalkOverlay
          card={petOf(walk.mint).card}
          demo={demo}
          game={game}
          pet={game.pets[walk.mint] ?? null}
          onClose={walked}
        />
      )}
      {quiz && petOf(quiz.mint) && (
        <PetQuiz
          game={game}
          state={petOf(quiz.mint).state}
          wear={wearOf(quiz.mint)}
          paysBond={game.pets[quiz.mint]?.quiz?.paysBond ?? false}
          findState={stateOfPet}
          onDone={quizzed}
        />
      )}
      {shop && game.ready && (
        <Shop
          game={game}
          onClose={() => setShop(false)}
          onBought={(keys) => {
            setShop(false)
            setDropped(keys)
            bought.markBought(keys)
          }}
        />
      )}
      <FlameMoments quiet={quiet} pet={topPet} />
      {showFriend && (
        <FriendMoment
          moment={friendMoment.moment}
          game={game}
          petState={topPetStateOf(game, petStates)}
          onClose={closeFriendMoment}
        />
      )}
      {game.ready && (
        <BadgeNote
          game={game}
          quiet={quiet && !friendMoment.moment}
          calm={goalsDoneOf(game)}
          onShelf={setAchievements}
        />
      )}
      {sharing && <ShareOpen card={sharing} onClose={() => setSharing(null)} />}
      {moodOpen && mood && (
        <MoodSheet mood={mood} coin={moodCoin} game={game} onClose={() => setMoodOpen(false)} />
      )}
      {basketOpen && (
        <BasketSheet
          scope={scope}
          pets={pets}
          game={game}
          demo={demo}
          pretend={!isOwner}
          meals={meals}
          bowlUsd={bowlUsd}
          now={now}
          onFed={fed}
          onClose={() => setBasketOpen(false)}
        />
      )}
      {flow && (
        <LayToRest
          wallet={wallet}
          isOwner={isOwner}
          demo={demo}
          cards={ghosts.map((ghost) => ghost.card)}
          mints={flow.mints}
          total={ghostCount}
          onClose={() => setFlow(null)}
          onDone={rested}
        />
      )}
    </div>
  )
}
