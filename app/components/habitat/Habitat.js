'use client'

import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { BasketSheet } from '@/app/components/basket/BasketSheet'
import { MoodJar, jarRowsOf } from '@/app/components/mood/MoodJar'
import { MoodSheet } from '@/app/components/mood/MoodSheet'
import { useMood } from '@/app/components/mood/useMood'
import { LayToRest } from '@/app/components/flows/LayToRest'
import { BadgeNote } from '@/app/components/habitat/BadgeNote'
import {
  DailyStrip,
  JarReveal,
  TomorrowList,
  goalsDoneOf
} from '@/app/components/habitat/DailyStrip'
import { DoneNote } from '@/app/components/habitat/DoneNote'
import { Graveyard } from '@/app/components/habitat/Graveyard'
import { Pen, PenList } from '@/app/components/habitat/Pen'
import { Ground } from '@/app/components/habitat/Ground'
import { SkyRoom, ThingField } from '@/app/components/habitat/HabitatThings'
import { GroundScenery } from '@/app/components/habitat/FieldScenery'
import { BackScenery, PondCell } from '@/app/components/habitat/Scenery'
import { sceneOf } from '@/app/components/habitat/sceneryLayout'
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
import { Sky, skyBackground } from '@/app/components/habitat/Sky'
import { Intro, useIntro } from '@/app/components/habitat/Intro'
import { useFirstVisit } from '@/app/components/habitat/useFirstVisit'
import { useShown } from '@/app/components/habitat/useShown'
import { useStray } from '@/app/components/habitat/useStray'
import { useGhostDetail, withGhostDetails } from '@/app/components/habitat/useGhostDetail'
import { useHabitat } from '@/app/components/habitat/useHabitat'
import { StraySpot } from '@/app/components/habitat/Stray'
import { VisitorSpot } from '@/app/components/habitat/Visitor'
import { FriendMoment, useFriendMoment } from '@/app/components/habitat/FriendMoments'
import { NoDataList } from '@/app/components/habitat/NoDataList'

import { QuietWelcome, Welcome, isQuietWelcome } from '@/app/components/habitat/Welcome'
import { eatsOf } from '@/app/components/sheet/actions'
import { PetDetails } from '@/app/components/sheet/PetDetails'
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
import { FlameMoments, useFlameWaiting } from '@/app/components/school/FlameMoment'
import { PetQuiz } from '@/app/components/school/PetQuiz'
import { School } from '@/app/components/school/School'
import { skyOf } from '@/app/lib/attention'
import { basketPetsOf } from '@/app/lib/basket/basket'
import { quizCoinOf } from '@/app/lib/mood/quiz'
import { isCalling, stateOf } from '@/app/lib/care/book'
import { useLivePets } from '@/app/lib/care/useLivePets'
import { SLEEPY_EGG } from '@/app/lib/demo'
import { DAY } from '@/app/lib/format'
import { useGame, useSampleDay } from '@/app/lib/game'
import { isPopularWallet } from '@/app/lib/popular'
import { habitatCardOf } from '@/app/lib/share/build'
import { useWallet } from '@/app/lib/solana/wallet'
import { useNow } from '@/app/lib/useNow'

// Grid pixels of open sky above the field, so the sun, clouds and rain have room of their own.
// A phone gets less, so the pets start higher up.
const SKY_ROWS = 24
const PHONE_SKY_ROWS = 12

const POPULAR_LOADING = 'Asking CoinGecko for the live prices of popular coins. Pets show up as ' +
  'soon as their numbers are in.'

const FIELD_CLASS = [
  'grid grid-cols-3 gap-x-1 gap-y-2 px-1',
  'sm:grid-cols-4 sm:px-4 lg:grid-cols-5'
].join(' ')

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

const PAGE_CLASS = 'mx-auto flex w-full max-w-5xl flex-col gap-2 px-3 pt-2 sm:gap-4 sm:px-4 sm:pt-5'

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
    <div className='flex flex-col items-center gap-2 px-4 pb-8 pt-2 text-center'>
      <Pet state={SLEEPY_EGG} size={110} withStyles={false} />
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
    error,
    loading,
    startedAt,
    refresh,
    refreshFresh
  } = useHabitat(wallet, { demo })

  const { account } = useWallet()
  const realNow = useNow()
  const sampleDay = useSampleDay(demo ? 'demo' : null)

  // The sample keeps its own clock, days ahead after "Next day", so its needs and its "today"
  // read that clock, the same one its answers and treats are stamped with.
  const now = demo && realNow !== null ? realNow + (sampleDay - 1) * DAY : realNow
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
  const mood = useMood(realNow === null ? null : moodCoin.coinId)
  const moodQuiz = mood?.quiz?.coinId === moodCoin.coinId
  const game = useGame(scope, live.map(stateOf), { frogAsks: moodQuiz })

  // The day's stray is asked for once the wallet's own pets are here.
  const stray = useStray(game.ready && live.length > 0)
  const firstVisit = useFirstVisit(scope)
  const intro = useIntro()
  const shown = useShown(scope, game)
  const shopSeen = useShopSeen(scope, game.things?.shop)
  const bought = useBoughtToday(scope, now === null ? null : Math.floor(now / DAY))
  const won = useWonThings(scope, game.ready ? game.things?.owned ?? [] : [])
  const [start, setStart] = useState(null)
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

  useTabTitle(live.filter(isCalling).length)

  if (!habitat && error) return <LoadFailed message={error} onRetry={refresh} />
  if (!habitat) {
    return <LoadingScene note={isPopularWallet(wallet) ? POPULAR_LOADING : undefined} />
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
  const scene = sceneOf(wallet)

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
  const away = !firstVisit || sampleDay > 1
  const welcomeWaits = Boolean(game.welcome) && away
  const busyElsewhere = Boolean(
    opened || flow || school || walk || quiz || shop || basketOpen || moodOpen || penOpen || sharing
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

  // The cells the field really fills: the visitor's spot draws nothing without a visitor.
  const visitorShows = game.ready && !visitWaits && Boolean(game.visitor?.pet)

  // Never a coin the wallet holds: that one is a pet here already.
  const strayHeld = pets.some((pet) => pet.state.address === stray?.mint)
  const strayShows = game.ready && Boolean(stray) && !strayHeld
  const fieldCells = pets.length + (visitorShows ? 1 : 0) + (strayShows ? 1 : 0)

  const closeFriendMoment = () => {
    if (visitWaits) setWalkedIn(friendMoment.moment.visitor.code)
    friendMoment.seen()
  }

  // The daily month's promise goes in the "All done for today" card only.
  const tomorrowLines = game.ready ? (game.tomorrow ?? []).map((item) => item.line) : []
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

  return (
    <div className={PAGE_CLASS}>
      <HabitatHeader
        wallet={wallet}
        demo={demo}
        habitat={habitat}
        pets={headerPets}
        ghosts={ghosts}
        bowlUsd={bowlUsd}
        ghostCount={ghostCount}
        counting={stillChecking}
        loading={loading}
        startedAt={startedAt}
        error={error}
        now={now}
        onOpen={openFromHeader}
        extras={(
          <PlayBar
            game={game}
            shown={shown}
            onSchool={() => setSchool({ kind: 'path' })}
            onBasket={canBasketHere ? () => setBasketOpen(true) : null}
            shopNew={shopSeen.hasNew}
            onShop={openShop}
          />
        )}
        titleAside={game.ready && <SampleClock sample={game.sample} />}
        share={(
          <ShareButton card={habitatCard} wallet={shareWallet} label='Share' small />
        )}
      />
      {step && (
        <DailyStrip
          game={game}
          shown={shown}
          step={step}
          tomorrow={tomorrow}
          faceOf={nextFaceOf}
          moodValue={mood?.value ?? null}
          onGo={goNext}
          onStart={startGoal}
          onOpenJar={() => setOpening(true)}
          onShop={openShop}
          onLater={game.laterStep ? () => game.laterStep() : null}
        />
      )}
      <DoneNote note={done} onClose={() => setDone(null)} />
      {quietWelcome && <QuietWelcome onClose={game.closeWelcome} />}
      <PixelFrame px={px} innerStyle={{ background: skyBackground(sky) }}>
        <Sky kind={sky} px={px} />
        <div className='relative'>
          <SkyRoom
            owned={owned}
            px={px}
            rows={skyRows}
            fresh={dropped}
            newToday={bought.newToday}
          />
          <BackScenery scene={scene} kind={sky} px={px} rows={skyRows} wide={wide} />
          {mood && <MoodJar value={mood.value} px={px} onOpen={() => setMoodOpen(true)} />}
        </div>
        <Ground px={px} className='pb-6 pt-1'>
          <GroundScenery scene={scene} px={px} wide={wide} />
          {pets.length === 0
            ? <EmptyField habitat={habitat} ghosts={ghosts.length} wallet={wallet} />
            : (
              <ThingField
                owned={owned}
                px={px}
                fresh={dropped}
                newToday={bought.newToday}
                paused={!quiet}
                className={FIELD_CLASS}
                cells={fieldCells}
                filler={(free) => <PondCell key='pond' free={free} scene={scene} px={px} />}
              >
                {pets.map((pet) => (
                  <PetSpot
                    key={pet.state.address}
                    card={pet.card}
                    state={spotStateOf(pet.state)}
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
                {game.ready && !visitWaits && (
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
        </Ground>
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
      <BowlRow
        wallet={wallet}
        demo={demo}
        pets={headerPets}
        bowlUsd={bowlUsd}
        className='sm:hidden'
      />
      {game.ready && <Postcards friends={game.friends} />}
      {step?.kind !== 'done' && tomorrowLines.length > 0 && (
        <TomorrowList lines={tomorrowLines} className='toy-card px-4 py-3' />
      )}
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
      {showIntro && <Intro states={petStates.map(spotStateOf)} onDone={intro.done} />}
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
          onShelf={(fresh) => setSchool({ kind: 'badges', fresh })}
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
