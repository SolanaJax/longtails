'use client'

import { useEffect, useRef, useState } from 'react'
import { SellFlow } from '@/app/components/flows/SellFlow'
import { Note } from '@/app/components/flows/parts'
import { fly } from '@/app/components/habitat/flight'
import { TreatCounter, sendTreats } from '@/app/components/habitat/TreatCounter'
import { mealSizeOf } from '@/app/components/pet/lib/appetite'
import { foodNameOf } from '@/app/components/pet/props/Food'
import { Attribution } from '@/app/components/shell/Attribution'
import { ActionDock } from '@/app/components/sheet/ActionDock'
import { TOUCH_NEEDS, askOf, dockOf, eatsOf, usdText } from '@/app/components/sheet/actions'
import { BondCard, Wardrobe } from '@/app/components/sheet/BondCard'
import { BoughtFold } from '@/app/components/sheet/Bought'
import { Checkup } from '@/app/components/sheet/Checkup'
import { CheckupQuestion } from '@/app/components/sheet/CheckupQuestion'
import { FeedPanel } from '@/app/components/sheet/FeedPanel'
import { isFirstBond } from '@/app/components/sheet/firstBond'
import { Fold, FoldsProvider, StillRow, useFolds } from '@/app/components/sheet/Fold'
import { GuessPanel } from '@/app/components/sheet/GuessPanel'
import { LevelMoment } from '@/app/components/sheet/LevelUp'
import { MealLogCard, MealPlanCard } from '@/app/components/sheet/MealCards'
import { statsLineOf } from '@/app/components/sheet/mealWords'
import { Needs } from '@/app/components/sheet/Needs'
import { NewsList } from '@/app/components/sheet/NewsList'
import { PetWeek } from '@/app/components/sheet/PetWeek'
import { PetHero, ageText } from '@/app/components/sheet/PetHero'
import { PetLinks } from '@/app/components/sheet/PetLinks'
import {
  canPlan,
  gmKeyOf,
  guessKeyOf,
  planKeyOf,
  lookNameOf,
  treatKeyOf,
  walkKeyOf
} from '@/app/components/sheet/playWords'
import { PriceChart } from '@/app/components/sheet/PriceChart'
import { SendVisit } from '@/app/components/sheet/SendVisit'
import { Stats } from '@/app/components/sheet/Stats'
import { VEIL_LINE } from '@/app/components/sheet/Veil'
import { WalkOverlay } from '@/app/components/sheet/WalkOverlay'
import { PetQuiz, QuizAsk } from '@/app/components/school/PetQuiz'
import { ShareButton } from '@/app/components/token/ShareButton'
import { appetiteLevelOf, feedCautionOf, healthOf, isGhost } from '@/app/lib/attention'
import { isWaiting } from '@/app/lib/care/book'
import { formatPrice, formatUsd, plural } from '@/app/lib/format'
import { BARE } from '@/app/lib/game/levels'
import { levelUpLineOf } from '@/app/lib/game/words'
import { BOND_GAINS, quietLineOf, utcDayOf } from '@/app/lib/pet/care'
import { planWarningOf, pretendBuyOf } from '@/app/lib/pet/meals'
import { zerosNoteOf } from '@/app/lib/plan/price'
import { play as playSound } from '@/app/lib/sound'
import { NEED_ACTIONS } from '@/app/lib/words'

const FEED_NEEDS = ['meal']

// What the bond card says after a level up, while the pet is still at that level: the game's
// line when it gave one (a level from care), else the same words for a level from a game action.
const reachedOf = (levelUp) => ({
  to: levelUp.to,
  line: levelUp.line ?? levelUpLineOf({ to: levelUp.to })
})

const isFarewell = (need) => need.kind === 'farewell'

const isNotFarewell = (need) => !isFarewell(need)

const isTouchNeed = (kind) => TOUCH_NEEDS.includes(kind)

const isFeedNeed = (kind) => FEED_NEEDS.includes(kind)

const scrollTo = (id) => {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

// The token API found this ghost alive again (or no longer listed), so its check-up and the lay
// to rest offer would both be wrong here.
const REVIVED = 'This one looks alive again. Refresh to see it with your pets.'

const RevivedNote = () => (
  <p className='px-5 text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>{REVIVED}</p>
)

// While its check-up question waits, the quiet line would give the answer away.
const CHECKUP_WAITS = 'Something in its numbers is off. Find it in its check-up.'

// With the question itself right under the pet, it needs no line pointing at it. When its ask is
// the news, the pet's own news line would say the same thing twice.
const heroLineOf = ({ checkupWaits, askPointsDown, newsAsk }) => {
  if (askPointsDown || newsAsk) return ''

  return checkupWaits ? CHECKUP_WAITS : null
}

const PANEL_CLASS = 'animate-fade mx-5 flex flex-col gap-3 rounded-3xl border-[2.5px] p-4'

const Panel = ({ label, children }) => (
  <section
    aria-label={label}
    className={PANEL_CLASS}
    style={{ borderColor: 'var(--edge)', background: 'var(--paper-2)' }}
  >
    {children}
  </section>
)

const TrimPanel = ({ item, state, onSold }) => (
  <Panel label='Trim or sell'>
    <h3 className='font-display text-xl font-bold leading-tight'>Trim or sell</h3>
    {item.available
      ? (
        <SellFlow
          mint={state.address}
          symbol={state.symbol}
          onSold={onSold}
          header={false}
          className=''
        />
      )
      : <Note tone='watch'>{item.why}</Note>}
  </Panel>
)

const layToRestWhy = ({ demo, canLayToRest }) => {
  if (demo) return 'Sample ghosts can\'t be laid to rest.'
  if (!canLayToRest) return 'Connect this wallet to lay it to rest.'

  return null
}

const MorePanel = ({ state, game, demo, ghost, revived, canLayToRest, onLayToRest }) => {
  const [why, setWhy] = useState(null)
  const restWhy = layToRestWhy({ demo, canLayToRest })

  const layToRest = () => {
    if (restWhy) {
      setWhy(restWhy)
      return
    }

    onLayToRest(state.address)
  }

  // Only a ghost can be laid to rest, so a live pet's panel does not offer it.
  const restable = ghost && !revived

  return (
    <Panel label='More'>
      <div className='flex flex-wrap gap-2'>
        {restable && (
          <button type='button' className='toy-button' onClick={layToRest}>Lay to rest</button>
        )}
        {demo && (ghost || isEgg(state)) && <p>Only a living, hatched pet can visit.</p>}
        {demo && !ghost && !isEgg(state) && <SendVisit game={game} state={state} />}
        {!demo && (
          <ShareButton
            path={`/t/${ state.address }`}
            title={`${ state.name } on Longtails`}
            text={state.headline}
          />
        )}
      </div>
      {why && (
        <p className='animate-fade text-sm font-bold' style={{ color: 'var(--ink-soft)' }}>{why}</p>
      )}
    </Panel>
  )
}

const WhyPanel = ({ label, why }) => (
  <Panel label={label}>
    <Note tone='watch'>{why}</Note>
  </Panel>
)


const canSpendOf = ({ demo, trade }) => demo || trade?.isOwner === true

const SIDE_LINE_CLASS = 'px-5 text-sm font-bold -mt-2'

// The meal plan's line up next to Feed ("Plan average: $0.0172. Price now: $0.018."), else the
// meal log's, with the price now beside it.
const MealSummary = ({ planLine, record, priceUsd }) => {
  if (planLine) return <p className={SIDE_LINE_CLASS}>{planLine}</p>

  const line = statsLineOf(record, priceUsd)
  if (!line) return null

  return (
    <p className={SIDE_LINE_CLASS}>
      {line}
      {Number.isFinite(priceUsd) && (
        <span style={{ color: 'var(--ink-soft)' }}> Price now {formatPrice(priceUsd)}.</span>
      )}
    </p>
  )
}

// A wallet only looked at cannot feed, so it gets the way on: a pretend meal plan once the
// Plans lesson is done, else the lesson. Pretend bags get the link only: the dock's note and
// the Feed key already say real meals are off.
const ViewOnlyNote = ({ pretend, planOpen, onPlan, onPlans }) => (
  <p className={SIDE_LINE_CLASS} style={{ color: 'var(--ink-soft)' }}>
    {!pretend && 'Connect this wallet to feed it. '}
    <button
      type='button'
      className='font-extrabold underline'
      style={{ color: 'var(--accent)' }}
      onClick={planOpen ? onPlan : onPlans}
    >
      {planOpen ? 'Or try a pretend meal plan' : 'Learn how plans work'}
    </button>
  </p>
)

const ASK_CLASS = 'mx-5 flex items-center gap-3 rounded-3xl border-[2.5px] px-4 py-3'

const ASK_STYLE = { background: 'var(--ask-bg)', borderColor: 'var(--ask-edge)' }

// The pet's own ask for a pretend meal plan, after the Plans lesson. One tap starts it.
// A sick pet's ask also says what a plan would do while it stays sick (planWarningOf).
const PlanAsk = ({ line, warning, onStart }) => (
  <section aria-label='Meal plan ask' className={`${ ASK_CLASS } flex-wrap`} style={ASK_STYLE}>
    <span className='min-w-0 flex-1 font-display text-lg font-bold leading-snug'>{line}</span>
    <button type='button' className='toy-button toy-button-primary shrink-0' onClick={onStart}>
      Start
    </button>
    {warning && <p className='w-full text-sm font-bold'>{warning}</p>}
  </section>
)

// The smallest meal a pretend plan starts with.
const PRETEND_MEAL_USD = 3

// One ask at a time under the pet, the first that fits: a check-up question waiting, the pet's
// own need, its quiz, then the meal plan ask. The others wait in "More about" at the bottom.
const ASK_ROWS = [
  { kind: 'checkup', isMatch: ({ checkupWaits, revived }) => checkupWaits && !revived },
  { kind: 'need', isMatch: ({ need }) => Boolean(need) },
  { kind: 'quiz', isMatch: ({ quizAsks }) => quizAsks },
  { kind: 'plan', isMatch: ({ planAsks }) => planAsks }
]

const askKindOf = (facts) => ASK_ROWS.find((row) => row.isMatch(facts))?.kind ?? null

const AGE_CLASS = 'px-5 text-xs font-bold'

const CANT_SELL_CLASS = 'mx-5 rounded-2xl border-2 px-3 py-2 text-sm font-extrabold'

const CANT_SELL_STYLE = { borderColor: 'var(--bad)', background: 'var(--bad-soft)' }

// A copycat or a stuck bag says so at the top of its sheet, before anything else.
const CantSellNote = ({ cantSell }) => (
  <p className={CANT_SELL_CLASS} style={CANT_SELL_STYLE}>{cantSell.line}</p>
)

/**
 * Everything about one pet: the big pet, what it wants, the action dock, feeding, the meal plan
 * and log, then stats, chart and check-up. Used by the habitat's pet sheet and by the token
 * page. `trade` is null where spending makes no sense. `meals` holds the meal book's actions
 * (fed, skip, plan, stop) and `mealRecord` this pet's plan and log. `wallet` is the real wallet
 * on screen, for "How it was bought": null in the sample, the popular coins and the token page.
 */
// From lg up the details split in two: the pet and what to do with it on the left, the numbers
// on the right. In a sheet each column scrolls on its own inside the panel; on a page the left
// column stays in view while the page scrolls. Below lg it is one column, as on a phone.
const LAYOUTS = {
  sheet: {
    root: [
      'flex flex-col gap-4 pb-8',
      'lg:grid lg:min-h-0 lg:flex-1 lg:grid-cols-2 lg:grid-rows-[minmax(0,1fr)] lg:gap-0 lg:pb-0'
    ].join(' '),
    side: 'flex flex-col gap-4 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:pb-6',
    main: [
      'flex flex-col gap-4 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain',
      'lg:scroll-pt-16 lg:border-l-2 lg:pb-8'
    ].join(' '),

    // Stays on top while the column scrolls, so the sheet's close button never sits on content.
    // It pulls the column up by less than the gap, so the first row starts under it, whole.
    title: 'lg:sticky lg:top-0 lg:z-20 lg:-mb-2 lg:min-h-16 lg:pt-0',
    titleStyle: { background: 'var(--bg)' }
  },
  page: {
    root: 'flex flex-col gap-5 pb-8 lg:grid lg:grid-cols-2 lg:items-start lg:gap-0 lg:pb-0',
    side: 'flex flex-col gap-5 lg:[@media(min-height:600px)]:sticky lg:top-20 lg:pb-6',
    main: 'flex flex-col gap-5 lg:border-l-2 lg:pb-8',
    title: 'lg:pt-5',
    titleStyle: {}
  }
}

// Free play keys first, then the keys that spend real money. A key shows only where it makes
// sense: ghosts only get a check-up, and the token page has no treats or guesses to keep.
const PLAY_KEYS = [
  { key: 'gm', shows: ({ ghost }) => !ghost },
  { key: 'treat', shows: ({ ghost, fun }) => !ghost && Boolean(fun) },
  { key: 'walk', shows: ({ ghost }) => !ghost },
  { key: 'guess', shows: ({ ghost, fun }) => !ghost && Boolean(fun) },
  {
    key: 'plan',
    shows: ({ fun, planOpen, state }) => planOpen && canPlan(state) && fun?.hasMonth === true
  },
  { key: 'checkup', shows: () => true }
]

const MONEY_KEYS = ['feed', 'trim', 'more']

const isEgg = (state) => state.stage === 'egg'

// Feed shows the usual meal's dollars when there is a meal plan. With a pretend plan the pet's
// ask already says "Pretend to feed $3", so this key, real money, says so: "Feed $3 for real".
// The sample and the popular coins' pretend bags have no real money, so there it stays "Feed".
const withMealPrice = (item, { planUsd, pretendPlan, demo, pretendBags = false }) => {
  if (item.key !== 'feed' || !planUsd) return item
  if (pretendPlan && (demo || pretendBags)) return item

  const usd = usdText(planUsd)

  return { ...item, label: pretendPlan ? `Feed ${ usd } for real` : `Feed ${ usd }` }
}

const playKeysOf = ({ dock, pet, treats, state, greeted, touchWaiting, planOpen }) => {
  const facts = { pet, treats, state, ghost: isGhost(state), egg: isEgg(state) }
  const dockItem = (key) => dock.find((item) => item.key === key)
  const shows = (row) => row.shows({ ghost: facts.ghost, fun: pet, planOpen, state })

  const made = {
    gm: () => gmKeyOf({ item: dockItem('gm'), greeted, touchWaiting }),
    treat: () => treatKeyOf(facts),
    walk: () => walkKeyOf(facts),
    guess: () => guessKeyOf(facts),
    plan: () => planKeyOf(facts),
    checkup: () => dockItem('checkup')
  }

  return PLAY_KEYS.filter(shows).map((row) => made[row.key]())
}

const greetedToday = (record, now) => {
  if (!Number.isFinite(now)) return false

  return utcDayOf(record?.answered?.greet) === utcDayOf(now)
}

// Which real money keys stay in view and which wait in "More about". Feed stays in view for a
// pet that eats, in the same place for each. A ghost can't eat or be sold, so it keeps only More
// in view (where it is laid to rest), with no bowl and no "Real money".
const moneyRowsOf = ({ resting, eats }) => {
  if (resting) return { shown: ['more'], tucked: [] }

  return eats
    ? { shown: ['feed'], tucked: ['trim', 'more'] }
    : { shown: [], tucked: MONEY_KEYS }
}

// The row with Feed is "Real money", with the bowl beside it. Without Feed, Trim and More are
// selling or sharing.
const moneyTitleOf = (keys) => (keys.includes('feed') ? 'Real money' : 'Sell or share')

const moneyAsideOf = ({ keys, resting, bowlUsd, pretendBags }) => {
  if (resting || !keys.includes('feed')) return null

  return <BowlNote bowlUsd={bowlUsd} pretend={pretendBags} />
}

const moneyKeysOf = ({ dock, meal, keys }) => {
  const isMoneyKey = (item) => keys.includes(item.key)

  return dock.filter(isMoneyKey).map((item) => withMealPrice(item, meal))
}

const BowlNote = ({ bowlUsd, pretend = false }) => {
  if (pretend) {
    return (
      <span className='text-xs font-extrabold' style={{ color: 'var(--ink-soft)' }}>
        Off: the bags are pretend
      </span>
    )
  }
  if (!Number.isFinite(bowlUsd)) return null

  return (
    <span className='text-xs font-extrabold' style={{ color: 'var(--ink-soft)' }}>
      {formatUsd(bowlUsd)} in the bowl
    </span>
  )
}

// A short bump on the bond bar when "+1" lands on it.
const bumpBar = (bar) => {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!bar || still) return

  bar.animate(
    [{ transform: 'scaleY(1)' }, { transform: 'scaleY(1.6)' }, { transform: 'scaleY(1)' }],
    { duration: 320, easing: 'ease-out' }
  )
}

const iconOf = (element) => element?.querySelector('svg') ?? element

// A panel that opens below the fold would look like nothing happened, so it scrolls into view.
const InView = ({ children }) => {
  const box = useRef(null)

  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches

    box.current?.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'nearest' })
  }, [])

  return <div ref={box} className='scroll-mb-6 scroll-mt-20'>{children}</div>
}

const gainOf = (kinds) => kinds.reduce((sum, kind) => sum + (BOND_GAINS[kind] ?? 0), 0)

// A sheet opened after a walk lets its slide-in settle before the bond flies.
const WALKED_AFTER_MS = 450

// The panel a sheet opens with, by what opened it: the guess or the feed panel.
const START_PANELS = {
  guess: { key: 'guess' },
  feed: { key: 'feed', stay: true }
}

// A planned meal that is due: its amount, so feeding goes straight to that meal's confirm.
const dueMealUsdOf = ({ game, mint }) => {
  const due = game?.meals?.due?.includes(mint)
  const usd = game?.meals?.plans?.[mint]?.amountUsd

  return due && usd > 0 ? usd : undefined
}

const isCheckupNeed = (need) => need.kind === 'checkup'

// A pretend plan's meal is one tap on its card, so it opens there instead of a feed panel.
const isPretendPlan = ({ game, mint }) => game?.meals?.plans?.[mint]?.pretend === true

const startPanelOf = ({ startAct, game, mint }) => {
  const panel = START_PANELS[startAct] ?? null
  if (startAct !== 'feed') return panel
  if (isPretendPlan({ game, mint })) return null

  return { ...panel, usd: dueMealUsdOf({ game, mint }) }
}

// The token page shows every part open; a pet sheet opens with them folded (see Fold).
const ALL_FOLDS = ['extra', 'stats', 'news', 'price', 'checkup']

const wearLineOf = (pet) => {
  const worn = pet.wear && pet.wear !== BARE

  return worn ? `Wearing: ${ lookNameOf(pet.wear) }` : 'Nothing on'
}

// One line on the "Health" row. Nothing of its health while its question waits.
const statsSummaryOf = ({ state, veiled }) => {
  if (veiled) return 'After its check-up'
  if (isGhost(state)) return 'Gone'

  const health = healthOf(state)

  return health === null ? null : `${ health } / 100`
}

const TITLE_CLASS = 'font-display hidden items-center px-5 pr-16 text-lg font-bold lg:flex'

// Heads the right column on wide screens. Room on the right for the sheet's close button.
const MainTitle = ({ className, style }) => (
  <h3 className={`${ TITLE_CLASS } ${ className }`} style={style}>
    How it is doing
  </h3>
)

export const PetDetails = ({
  layout = 'sheet',
  card,
  state,
  care,
  onAnswer,
  now,
  demo = false,
  trade = null,
  onLayToRest,
  onSold,
  onFed,
  detailFailed = false,
  plan = null,
  onRetryDetail,
  mealRecord = null,
  meals = null,
  bowlUsd = null,
  game = null,
  start = null,
  onSchool = null,
  findState = null,
  wallet = null
}) => {
  const ghost = isGhost(state)
  const revived = Boolean(card.revived)
  const resting = ghost && !revived

  // The token route has no wallet holdings. A connection alone cannot prove ownership.
  const unheld = layout === 'page' && !(state.holding?.amount > 0)
  const needs = revived ? care.needs.filter(isNotFarewell) : care.needs
  const [need = null] = needs
  const [moment, setMoment] = useState(null)
  const startAct = start?.act ?? null
  const [panel, setPanel] = useState(() => startPanelOf({ startAct, game, mint: state.address }))
  const [meal, setMeal] = useState(null)
  const [levelUp, setLevelUp] = useState(null)
  const [reached, setReached] = useState(null)
  const [walking, setWalking] = useState(startAct === 'walk')
  const [quizzing, setQuizzing] = useState(startAct === 'quiz')

  // The bond is one slim row until tapped. "Treat" from the Next button opens it at once, as it
  // lands on what the next treats buy.
  const [bondOpen, setBondOpen] = useState(startAct === 'treat')
  const heroPet = useRef(null)
  const bondBar = useRef(null)
  const askBox = useRef(null)
  const mint = state.address
  const fun = game?.ready ? game.pets[mint] ?? null : null

  const species = state.kind?.species ?? null
  const planUsd = mealRecord?.plan?.amountUsd ?? null
  const canLayToRest = Boolean(onLayToRest) && !demo
  const priceUsd = card.facts?.priceUsd ?? null
  const liquidityUsd = card.facts?.liquidityUsd ?? null
  const sick = appetiteLevelOf(state) === 'sick'
  const cantSell = card.cantSell ?? null
  const pretendScope = demo || !canSpendOf({ demo, trade })
  const checkupOpen = fun?.checkup?.open === true
  const [checkupAsk, setCheckupAsk] = useState(() => (checkupOpen ? game.checkupQuiz(mint) : null))
  const [checkupAnswered, setCheckupAnswered] = useState(false)

  // A sheet opened before the game was in (a reload on the pet's page) gets its question once
  // the game says it waits, so the sheet never shows the answer first. Kept once asked, so the
  // answer stays on screen after it.
  if (checkupOpen && !checkupAsk) {
    const question = game.checkupQuiz(mint)
    if (question) setCheckupAsk(question)
  }

  // Until the game is in, a pet that wants a check-up may have a question waiting: its sheet
  // shows nothing of what is wrong until that is known.
  const gameLoading = Boolean(game) && !game.ready
  const mayAsk = gameLoading && needs.some(isCheckupNeed)
  const checkupWaits = (Boolean(checkupAsk) || mayAsk) && !checkupAnswered

  // Its conditions are drawn on it (a suitcase for sellers, a leash for a mint key), so the
  // waiting question would be answered by the picture.
  const heroState = checkupWaits ? { ...state, conditions: [] } : state
  const heroCard = checkupWaits ? { ...card, state: heroState } : card
  const cantSellNote = checkupWaits && cantSell?.kind === 'stuck' ? null : cantSell
  const [bondNote, setBondNote] = useState(false)
  const folds = useFolds(layout === 'page' ? ALL_FOLDS : [])
  const showCheckup = () => folds.reveal('checkup', 'pet-checkup')

  // A check-up that asks (or may ask) its question today comes right under the pet, open: it is
  // today's question. While it waits, the pet's "Check me over?" ask would only point at it.
  const checkupAsks = (Boolean(checkupAsk) || mayAsk) && !revived
  const askPointsDown = checkupWaits && need?.kind === 'checkup'

  const dock = dockOf({ state, card, need, trade, bowlUsd, demo })
  const itemOf = (key) => dock.find((item) => item.key === key)

  const pretendPlan = isPretendPlan({ game, mint })
  const ask = need && askOf(need, {
    foodName: foodNameOf(species),
    planUsd,
    pretendPlan,
    canLayToRest,
    actions: NEED_ACTIONS
  })

  // A short happy moment in the hero and a thank-you line, once per answered need or feed.
  const cheer = (extra) => {
    setMoment((last) => ({ kinds: [], ...extra, key: (last?.key ?? 0) + 1 }))
  }

  // "+N" flies from the ask to the bond bar, then `after` runs, like scrolling to the check-up.
  const flyBond = (kinds, after) => {
    const gain = gainOf(kinds)
    const target = bondBar.current
    if (!(gain > 0) || !target) return after?.()

    fly({
      from: askBox.current,
      to: target,
      text: `+${ gain }`,
      onLand: () => {
        bumpBar(target)
        after?.()
      }
    })
  }

  const answer = (kinds, extra = {}, after = null) => {
    kinds.forEach((kind) => onAnswer(kind))
    cheer({ kinds, ...extra })
    flyBond(kinds, after)
  }

  // A level reached through a game action. The game put the new look on by itself, unless the
  // pet wears a look the player picked (lookWorn false): then the moment offers it.
  const showLevel = (change) => {
    if (!(change.levelAfter > change.levelBefore)) return

    const { look, lookWorn } = change
    setLevelUp({ to: change.levelAfter, look, lookWorn, key: Date.now() })
  }

  // "+N" rises from the pet to the bond bar, which bumps when it lands. The first bond ever
  // earned also says what bond is, under the bar.
  const showBond = (change) => {
    if (!(change.bond > 0)) return showLevel(change)

    if (isFirstBond(change.bond)) setBondNote(true)

    fly({
      from: heroPet.current,
      to: bondBar.current,
      text: `+${ change.bond }`,
      onLand: () => {
        bumpBar(bondBar.current)
        showLevel(change)
      }
    })
  }

  // gm goes through the game, which answers the greet need, counts today's goal and pays the
  // first gm of the day. Other touch needs (comfort, celebrate, rest) are answered as before.
  const answerTouch = (kinds, from = null) => {
    if (!fun) return answer(kinds)

    const others = kinds.filter((kind) => kind !== 'greet')
    const change = game.greet(mint)
    others.forEach((kind) => onAnswer(kind))
    if (!change.ok) return cheer({ kinds: others })

    cheer({ kinds: ['greet', ...others], bond: (change.bond ?? 0) + gainOf(others) })

    sendTreats({ amount: change.treats, from: from ?? heroPet.current })
    showBond(change)
  }

  // Returns the game's change, so a refused tap can say why where it was tapped.
  const giveTreat = (key, count = 1) => {
    const change = game.giveTreat(mint, count)
    if (!change.ok) return change

    playSound('treat')
    fly({
      from: iconOf(key),
      to: heroPet.current,
      node: iconOf(key),
      onLand: () => {
        setMeal({ size: 'treat', key: Date.now() })
        showBond(change)
      }
    })

    return change
  }

  const luckyPat = () => {
    if (!fun) return

    const change = game.luckyPat(mint)
    if (change.ok) showBond(change)
  }

  // A level reached through care (a need answered) shows once, then is marked as seen.
  const careLevelUp = !levelUp && fun?.levelUp
    ? { ...fun.levelUp, key: `care-${ fun.levelUp.to }`, care: true }
    : null

  const shownLevelUp = levelUp ?? careLevelUp

  const levelUpDone = () => {
    if (shownLevelUp?.care) game.seeLevelUp(mint)
    if (shownLevelUp) setReached(reachedOf(shownLevelUp))
    setLevelUp(null)
  }

  const stillAtReached = Boolean(reached) && reached.to === fun?.level.level
  const reachedLine = stillAtReached ? reached.line : null

  const pendingOf = (isMatch) => needs.map((item) => item.kind).filter(isMatch)

  const onPet = () => {
    const kinds = pendingOf(isTouchNeed)
    if (kinds.length > 0) answerTouch(kinds)
  }

  // Tapping an open dock button closes its panel. The ask and the cards only ever open one.
  const toggle = (key, extra = {}) => {
    const stays = extra.anyway || extra.stay

    setPanel((open) => (open?.key === key && !stays ? null : { key, ...extra }))
  }

  const skip = () => {
    meals?.skip(state.address, { at: Date.now(), sick: true })
    answer(pendingOf((kind) => kind === 'skip'))
  }


  const fed = (result) => {
    if (result.outcome !== 'confirmed') return

    meals?.fed(state.address, { ...result, at: Date.now() })
    answer(pendingOf(isFeedNeed), { fed: { ...result, symbol: state.symbol } })
    setMeal({ size: mealSizeOf(Number(result.usd)), key: Date.now() })
    scrollTo('pet-hero')
    onFed?.(result)
  }

  const savePlan = (next) => {
    meals?.plan(state.address, { ...next, pretend: pretendScope })
  }

  // The pet's own ask: a pretend plan of the smallest meal, every day.
  const startPretendPlan = () => {
    meals?.plan(state.address, { amountUsd: PRETEND_MEAL_USD, every: 'day', pretend: true })
    playSound('pickup')
    window.setTimeout(() => scrollTo('pet-plan'), 50)
  }

  // A pretend meal: one tap, no wallet, logged at the price now.
  const pretendMeal = (usd) => {
    if (!Number.isFinite(priceUsd)) return

    meals?.pretendFed(state.address, { priceUsd, amountUsd: usd, liquidityUsd })

    // "Pretend meal: $3 after a 0.3% fee and 0.1% slippage. No money moved."
    const quote = pretendBuyOf({ usd, priceUsd, liquidityUsd })
    const after = quote ? ` ${ quote.line }` : ''
    const head = `Pretend meal: ${ usdText(usd) }${ after }. No money moved.`
    answer(pendingOf(isFeedNeed), { head })
    setMeal({ size: mealSizeOf(Number(usd)), key: Date.now() })
    playSound('treat')
  }

  // A paid walk gives bond, which can reach a level, played like a treat's. Its milestone
  // shows after the walk's own card.
  const playWalk = (change) => {
    if (!change?.ok) return

    if (change.bond > 0 || change.levelAfter > change.levelBefore) showBond(change)
  }

  const walked = (change) => {
    setWalking(false)
    playWalk(change)
  }

  // A walk from the Next button or a bubble ran without the sheet; its bond plays here after.
  // "Treat" opens on the bond bar, with what the next treats buy, and "wants a check-up" on its
  // question, so one tap on the Next button lands on the thing it names.
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return

    started.current = true
    const bondCard = bondBar.current?.closest('section')
    if (startAct === 'treat') bondCard?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    if (startAct === 'checkup') showCheckup()
    if (startAct === 'walked') window.setTimeout(() => playWalk(start.change), WALKED_AFTER_MS)
  })

  // A right answer plays like a treat: hearts, "+1" to the bond bar, then any level up.
  const quizzed = (change) => {
    setQuizzing(false)
    if (!change?.ok || !change.right) return

    cheer({ head: change.bond > 0 ? `Right answer! +${ change.bond } bond.` : 'Right answer!' })
    showBond(change)
  }

  // With a question waiting, the check-up need is answered by the question, not by opening it.
  const checkup = () => {
    const kinds = pendingOf((kind) => kind === 'checkup')
    if (kinds.length === 0 || (checkupAsk && !checkupAnswered)) return showCheckup()

    answer(kinds, {}, showCheckup)
  }

  const answerCheckup = (right) => {
    const change = game.answerCheckup(mint, { right })
    setCheckupAnswered(true)
    if (!change.ok) return change

    cheer({ head: right ? 'You found it.' : 'Thanks for checking on me.' })
    showBond(change)

    return change
  }

  // A planned meal: one tap for a pretend plan, the real confirm with the plan's amount else.
  const feedPlanned = (usd) => {
    if (isPretendPlan({ game, mint })) return pretendMeal(usd)

    toggle('feed', { anyway: sick, stay: true, usd })
  }

  const DOCK_ACTS = {
    gm: (anyway, key) => answerTouch(pendingOf(isTouchNeed), key),
    feed: (anyway) => toggle('feed', { anyway, usd: dueMealUsdOf({ game, mint }) }),
    trim: () => toggle('trim'),
    checkup,
    more: () => toggle('more'),
    treat: (anyway, key) => giveTreat(key),
    walk: () => setWalking(true),
    guess: () => toggle('guess'),
    plan: () => onSchool?.({ kind: 'plan', mint })
  }

  const ASK_ACTS = {
    answer: () => (isTouchNeed(need.kind) ? answerTouch([need.kind]) : answer([need.kind])),
    checkup,
    read: () => answer(['read'], {}, () => folds.reveal('news', 'pet-news')),
    farewell: () => {
      answer(['farewell'])
      if (canLayToRest) onLayToRest(state.address)
    },
    feed: () => feedPlanned(dueMealUsdOf({ game, mint }) ?? planUsd),
    skip
  }

  const feedItem = itemOf('feed')
  const feedOpen = feedItem.available || (panel?.anyway && feedItem.anyway)
  const feedWarning = feedCautionOf(state)

  const feedFacts = {
    mint: state.address,
    symbol: state.symbol,
    species,
    priceUsd,
    liquidityUsd,
    bowlUsd,
    usualUsd: planUsd,
    sample: demo
  }

  const planAskOpen = Boolean(fun && game.school.planAskOpen)
  const planView = game?.meals?.plans?.[mint] ?? null
  const canPlanHere = eatsOf(state) && !revived && !cantSell
  const canShowPlan = canSpendOf({ demo, trade }) || planAskOpen || Boolean(planView)

  // A paused plan (a ghost, or a pet that does not eat) still shows, with why it is paused.
  const paused = Boolean(planView?.paused)
  const showPlan = !unheld && (paused || (canPlanHere && canShowPlan))

  // The plan card says why it is paused, and before the first meal it says when one is due, so
  // the summary under the dock does not say "No planned meal yet" above it.
  const firstMealWaits = showPlan && planView?.averagePriceUsd == null
  const planLine = paused || firstMealWaits ? null : planView?.line ?? null

  // A ghost's coins can't be sold, so its meals get no price now and no "Worth" line.
  const mealPriceUsd = ghost ? null : priceUsd

  // The ask and the "Connect to feed it" note lead to the plan section, so they only show where
  // that section can: never on a pet that does not eat (SOL, a stablecoin, an egg).
  const planAsk = canPlanHere && game?.planAsk?.mint === mint ? game.planAsk : null
  const viewOnly = Boolean(onSchool) && canPlanHere && !canSpendOf({ demo, trade })
  const pretendBags = trade?.pretend === true

  const quizAsks = Boolean(fun?.quiz?.open) && !cantSell
  const planAsks = Boolean(planAsk) && !planView
  const askKind = askKindOf({ checkupWaits, revived, need, quizAsks, planAsks })
  const newsAsk = askKind === 'need' && need.kind === 'read'
  const money = unheld
    ? { shown: [], tucked: [] }
    : moneyRowsOf({ resting, eats: eatsOf(state) })

  const mealFacts = { planUsd, pretendPlan, demo, pretendBags }
  const age = ageText({ state, ageStatus: card.acquiredAtStatus, now, pretend: pretendBags })

  // A coin with no pool has no price line to draw (habitat/cards.js chartFieldOf): its Price row
  // says so and opens nothing.
  const noChartLine = !demo && card.chart?.can === false ? card.chart.line ?? null : null

  // A price with its zeros counted ("$0.0₄2445") says once what the small number means.
  const zerosNote = !ghost && Number.isFinite(priceUsd) ? zerosNoteOf(priceUsd) : null

  const look = LAYOUTS[layout]
  const onDock = (key, anyway, element) => DOCK_ACTS[key](anyway, element)
  const dressable = fun && !ghost && !isEgg(state)

  // Free play sits right under the name, so Walk is on a phone's first screen. The token page
  // gets the same row, without the keys that need a game.
  const playRow = (
    <ActionDock
      items={playKeysOf({
        dock,
        pet: fun,
        treats: game?.treats ?? 0,
        state,
        greeted: greetedToday(care.record, now),
        touchWaiting: pendingOf(isTouchNeed).length > 0,
        planOpen: Boolean(onSchool && game?.school?.planOpen)
      })}
      open={panel?.key ?? null}
      species={species}
      title={ghost ? null : 'Play'}
      aside={fun && <TreatCounter treats={game.treats} />}
      onOpen={onDock}
      className='px-0 pt-2'
    />
  )

  // With another ask in its place (the quiz, the plan ask), the calm line steps aside.
  const quietLine = checkupWaits ? CHECKUP_WAITS : quietLineOf(state)
  const calmLine = askKind ? null : quietLine

  const quizAsk = quizAsks && (
    <QuizAsk
      symbol={state.symbol}
      paysBond={fun.quiz.paysBond}
      line={game.petQuizPay?.line ?? null}
      onStart={() => setQuizzing(true)}
    />
  )

  const planAskCard = planAsks && (
    <PlanAsk line={planAsk.line} warning={planWarningOf(state)} onStart={startPretendPlan} />
  )

  // A real money row: Feed in view, or the rest in "More about" (moneyRowsOf).
  const moneyDock = (keys) => (
    <ActionDock
      items={moneyKeysOf({ dock, meal: mealFacts, keys })}
      open={panel?.key ?? null}
      species={species}
      title={resting ? 'More' : moneyTitleOf(keys)}
      aside={moneyAsideOf({ keys, resting, bowlUsd, pretendBags })}
      onOpen={onDock}
    />
  )

  const tradePanel = (
    <>
      {panel?.key === 'trim' && (
        <InView key='trim'>
          <TrimPanel item={itemOf('trim')} state={state} onSold={onSold} />
        </InView>
      )}
      {panel?.key === 'more' && (
        <InView key='more'>
          <MorePanel
            game={game}
            state={state}
            demo={demo}
            ghost={ghost}
            revived={revived}
            canLayToRest={canLayToRest}
            onLayToRest={onLayToRest}
          />
        </InView>
      )}
    </>
  )

  const hasExtra = [
    age,
    quizAsks && askKind !== 'quiz',
    planAsks && askKind !== 'plan',
    viewOnly,
    dressable,
    money.tucked.length > 0
  ].some(Boolean)

  // Folded, the row above it is its title.
  const checkupCard = (folded) => (
    <Checkup
      vitals={state.vitals ?? []}
      waiting={isWaiting(card)}
      failed={detailFailed}
      plan={plan}
      onRetry={onRetryDetail}
      sample={demo}
      now={now}
      school={onSchool && fun ? game.school : null}
      onLearn={(key) => onSchool({ kind: 'lesson', key })}
      hideRows={checkupWaits}
      focusKey={checkupAsk?.answer ?? null}
      titled={!folded}
      ask={checkupAsk && (
        <CheckupQuestion
          symbol={state.symbol}
          question={checkupAsk}
          onAnswer={answerCheckup}
        />
      )}
    />
  )

  return (
    <FoldsProvider reveal={folds.reveal}>
      <div className={look.root} data-walking={walking || undefined}>
        <div className={look.side}>
          {cantSellNote && <CantSellNote cantSell={cantSellNote} />}
          <PetHero
            state={heroState}
            onPet={onPet}
            ageStatus={card.acquiredAtStatus}
            pretend={pretendBags}
            now={now}
            cheer={moment?.key ?? 0}
            meal={meal}
            onMealEnd={() => setMeal(null)}
            wear={fun?.wear ?? null}
            onLuckyPat={luckyPat}
            levelUp={null}
            petRef={heroPet}
            factsOnly={unheld}
            headline={heroLineOf({ checkupWaits, askPointsDown, newsAsk })}
            under={(
              <>
                {!ghost && <PetWeek state={state} veiled={checkupWaits} className='lg:hidden' />}
                {playRow}
              </>
            )}
            withAge={false}
          />
          {checkupAsks && checkupCard(false)}
          {!unheld && (
            <div ref={askBox} hidden={askKind === 'checkup'}>
              <Needs
                need={need}
                ask={ask}
                record={care.record}
                moment={moment}
                symbol={state.symbol}
                species={species}
                reason={checkupWaits ? null : state.appetite?.reason ?? null}
                calmLine={calmLine}
                canLayToRest={canLayToRest}
                onAct={() => ASK_ACTS[ask.act]()}
                onAnyway={() => toggle('feed', { anyway: true })}
              />
            </div>
          )}
          {askKind === 'quiz' && quizAsk}
          {askKind === 'plan' && planAskCard}
          {fun && panel?.key === 'guess' && <GuessPanel state={state} pet={fun} game={game} />}
          {fun && (
            <BondCard
              state={heroState}
              pet={fun}
              barRef={bondBar}
              treats={game.treats}
              onTreat={giveTreat}
              note={bondNote}
              reached={reachedLine}
              folded={!bondOpen}
              onUnfold={() => setBondOpen(true)}
            />
          )}
          {money.shown.length > 0 && moneyDock(money.shown)}
          <MealSummary planLine={planLine} record={mealRecord} priceUsd={mealPriceUsd} />
          {!unheld && panel?.key === 'feed' && (
            <InView key='feed'>
              {feedOpen
                ? (
                  <FeedPanel
                    key={panel.usd ?? 'pick'}
                    facts={feedFacts}
                    warning={checkupWaits && feedWarning ? VEIL_LINE : feedWarning}
                    askUsd={panel.usd ?? null}
                    onFed={fed}
                    onClose={() => setPanel(null)}
                  />
                )
                : <WhyPanel label='Feed' why={checkupWaits ? VEIL_LINE : feedItem.why} />}
            </InView>
          )}
          {money.shown.includes(panel?.key) && tradePanel}
          {hasExtra && (
            <Fold
              title={`More about ${ state.symbol }`}
              open={folds.isOpen('extra')}
              onToggle={() => folds.toggle('extra')}
            >
              <div className='flex flex-col gap-4'>
                {age && <p className={AGE_CLASS} style={{ color: 'var(--muted)' }}>{age}</p>}
                {quizAsks && askKind !== 'quiz' && quizAsk}
                {planAsks && askKind !== 'plan' && planAskCard}
                {viewOnly && panel?.key !== 'feed' && (
                  <ViewOnlyNote
                    pretend={pretendBags}
                    planOpen={planAskOpen}
                    onPlan={() => scrollTo('pet-plan')}
                    onPlans={() => onSchool({ kind: 'lesson', key: 'plans' })}
                  />
                )}
                {dressable && !demo && (
                  <div className='flex px-5'>
                    <SendVisit game={game} state={state} />
                  </div>
                )}
                {money.tucked.length > 0 && moneyDock(money.tucked)}
                {money.tucked.includes(panel?.key) && tradePanel}
                {dressable && (
                  <Fold
                    title='Wardrobe'
                    summary={wearLineOf(fun)}
                    open={folds.isOpen('looks')}
                    onToggle={() => folds.toggle('looks')}
                  >
                    <Wardrobe
                      state={heroState}
                      pet={fun}
                      titled={false}
                      onWear={(key) => game.wear(mint, key)}
                    />
                  </Fold>
                )}
              </div>
            </Fold>
          )}
          {revived && <RevivedNote />}
          {shownLevelUp && (
            <LevelMoment
              key={shownLevelUp.key}
              levelUp={shownLevelUp}
              state={heroState}
              wear={fun?.wear ?? null}
              onWear={(look) => game.wear(mint, look)}
              onDone={levelUpDone}
            />
          )}
          {quizzing && fun && (
            <PetQuiz
              game={game}
              state={heroState}
              wear={fun.wear}
              paysBond={fun.quiz.paysBond}
              findState={findState}
              onDone={quizzed}
            />
          )}
          {walking && (
            <WalkOverlay
              card={heroCard}
              demo={demo}
              game={fun ? game : null}
              pet={fun}
              onClose={walked}
            />
          )}
        </div>
        <div data-sheet-main className={look.main} style={{ borderColor: 'var(--line)' }}>
          <MainTitle className={look.title} style={look.titleStyle} />
          {!ghost && (
            <PetWeek state={state} veiled={checkupWaits} className='mx-5 hidden lg:block' />
          )}
          {showPlan && (
            <MealPlanCard
              record={mealRecord}
              view={planView}
              now={now}
              sick={sick}
              reason={checkupWaits ? null : state.appetite?.reason ?? null}
              pretend={pretendScope}
              ask={planAsk}
              state={state}
              canSet={canSpendOf({ demo, trade }) ? !demo || planAskOpen : planAskOpen}
              onStart={startPretendPlan}
              onSave={savePlan}
              onStop={() => meals?.stop(state.address)}
              onFeed={feedPlanned}
              onSkip={skip}
            />
          )}
          <MealLogCard
            record={mealRecord}
            symbol={state.symbol}
            priceUsd={mealPriceUsd}
            totals={!(showPlan && planView?.lines?.length)}
          />
          <BoughtFold
            wallet={wallet}
            owner={trade?.isOwner === true}
            state={state}
            cantSell={cantSell}
            priceUsd={priceUsd}
            now={now}
            open={folds.isOpen('bought')}
            onToggle={() => folds.toggle('bought')}
          />
          {!revived && !checkupAsks && (
            <Fold
              title='Check-up'
              open={folds.isOpen('checkup')}
              onToggle={() => folds.toggle('checkup')}
            >
              {checkupCard(true)}
            </Fold>
          )}
          <Fold
            title='Health'
            summary={statsSummaryOf({ state, veiled: checkupWaits })}
            open={folds.isOpen('stats')}
            onToggle={() => folds.toggle('stats')}
          >
            <Stats
              state={state}
              facts={card.facts}
              record={care.record}
              bagSale={card.bagSale ?? null}
              waiting={isWaiting(card)}
              bond={!fun && !unheld}
              level={game?.pets?.[mint]?.level ?? null}
              veiled={checkupWaits}
            />
          </Fold>
          {card.news.length > 0 && (
            <Fold
              id='pet-news'
              title='News'
              summary={plural(card.news.length, 'story', 'stories')}
              open={folds.isOpen('news')}
              onToggle={() => folds.toggle('news')}
            >
              <NewsList news={card.news} now={now} titled={false} />
            </Fold>
          )}
          {!ghost && noChartLine && (
            <StillRow
              title='Price'
              summary={Number.isFinite(priceUsd) ? formatPrice(priceUsd) : null}
              line={noChartLine}
            />
          )}
          {!ghost && !noChartLine && (
            <Fold
              title='Price'
              summary={Number.isFinite(priceUsd) ? formatPrice(priceUsd) : null}
              open={folds.isOpen('price')}
              onToggle={() => folds.toggle('price')}
            >
              <PriceChart card={card} demo={demo} plan={plan} titled={false} />
            </Fold>
          )}
          {zerosNote && (
            <p className='-mt-1 px-5 text-xs font-bold' style={{ color: 'var(--ink-soft)' }}>
              {zerosNote}
            </p>
          )}
          <PetLinks card={card} demo={demo} />
          <div className='px-5'>
            <Attribution sample={demo} />
          </div>
        </div>
      </div>
    </FoldsProvider>
  )
}
