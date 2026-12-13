import { LOOK_NAMES } from '@/app/components/sheet/playWords'
import { formatCount, plural } from '@/app/lib/format'
import { LEVEL_NAMES, SCHOOL_LOOKS } from '@/app/lib/game/levels'
import { WEEK_TEST_WORDS } from '@/app/lib/game/words'
import { weekGradeOf } from '@/app/lib/game/week'
import { LADDER, LADDER_TWO } from '@/app/lib/plan/ladder'
import { gapPercentOf } from '@/app/lib/plan/round'
import { RANKS } from '@/app/lib/school/path'
import { UNIT_TITLES } from '@/app/lib/school/words'
import { badgeOf } from '@/app/lib/share/badges'
import { BUYS } from '@/app/lib/share/buys'
import {
  dailyAnswerWords,
  dailyWords,
  isDailyAnswerSound,
  isDailySound
} from '@/app/lib/share/daily'
import {
  PLAN_STAT,
  answerWords,
  duelWords,
  isAnswerSound,
  isDuelSound
} from '@/app/lib/share/duel'
import {
  ADDRESS,
  PET,
  PLAYER_ID,
  PRICE,
  int,
  maybe,
  SMALL_PET,
  list,
  pick,
  tail
} from '@/app/lib/share/fields'
import {
  BADGE_KEYS,
  FLAME_DAYS,
  MONTH_KEYS,
  NEED_KEYS,
  PLAN_OUTCOMES
} from '@/app/lib/share/lists'

// Every kind of share card, one row each: its number in a code, its fields, the rule that ties
// the fields together, and its words. Every word on a card comes from here and the game's own
// word lists; a code only picks numbers and keys. `name` is the pet's ticker, or null when the
// game does not know it without the network, and the words then say "my pet".
//
// Truth rules for the words: no buy or sell advice, no promise of money, never that a plan
// beats picking days most of the time, that a plan stops a fall or that prices go up.

const MONTHS = [...LADDER, ...LADDER_TWO]

const monthOf = (key) => MONTHS.find((month) => month.key === key)

const monthNumberOf = (key) => MONTH_KEYS.indexOf(key) + 1

const LADDER_SIZE = LADDER.length

const PLAN_TIE_MOST = 0

const subjectOf = (name) => name ?? 'My pet'

const objectOf = (name) => name ?? 'my pet'

const capitalOf = (words) => `${ words.charAt(0).toUpperCase() }${ words.slice(1) }`

const lookNameOf = (look) => (LOOK_NAMES[look] ?? 'new look').toLowerCase()

// "a grad cap", "an empty bowl"
const withArticle = (words) => `${ /^[aeiou]/i.test(words) ? 'an' : 'a' } ${ words }`

// The pet the player shares. A badge card shows its badge instead, and a duel card the game's
// own pet (share/view.js), so the picture is never empty.
const PET_FIELD = ['pet', PET]

const isLeveled = (card) => card.pet.level >= 2

const isFair = ({ right, of }) => right <= of

const isWeekSound = ({ right, total, flat }) => right <= total && flat <= total

const isPlanSound = ({ outcome, by }) => {
  return outcome === 'tie'
    ? by <= PLAN_TIE_MOST
    : by > PLAN_TIE_MOST
}

const isGhostPet = (card) => card.pet.stage === 'ghost'

const HEALTH_NEEDS = ['weak', 'unwell']

// `checkups` is a tail field: a card from before it has none.
const isHabitatSound = (card) => {
  const { pets, unwell, checkups = 0, untraded = 0, need, health } = card
  const wantsHealth = HEALTH_NEEDS.includes(need)

  return unwell + checkups <= pets && untraded <= pets && wantsHealth === (health !== null)
}

const always = () => true

// The habitat card draws its main pet and up to 5 more beside it.
export const HABITAT_OTHERS = 5

const levelWords = ({ pet: { level } }, name) => {
  const levelName = LEVEL_NAMES[level - 1]

  return {
    title: `${ subjectOf(name) } reached level ${ level }`,
    stat: levelName,
    line: 'Bond grows from right answers, walks and treats.',
    posts: [
      `${ subjectOf(name) } reached level ${ level } in Longtails: ${ levelName }. ` +
        'Coins are little pets here, and I learn to invest by looking after them.',
      `Level ${ level } with ${ objectOf(name) } in Longtails. We are "${ levelName }" now. ` +
        'Bond grows from right answers, walks and treats.',
      `I got ${ objectOf(name) } to level ${ level } in Longtails, the game where your coins ` +
        'are little pets you look after a few minutes a day.'
    ]
  }
}

const unitWords = ({ unit }) => {
  const title = UNIT_TITLES[unit - 1]
  const look = SCHOOL_LOOKS[unit - 1]
  const hat = withArticle(lookNameOf(look))

  return {
    title: `Unit ${ unit } done: ${ title }`,
    stat: `Unit ${ unit } of ${ UNIT_TITLES.length }`,
    line: `Every pet gets ${ hat } for it.`,
    wear: look,
    posts: [
      `I finished unit ${ unit } of the Longtails school, "${ title }", and my pets won ` +
        `${ hat }. Short lessons with coins as pets.`,
      `Every one of my pets wears ${ hat } now: I finished "${ title }", unit ${ unit } of ` +
        'the Longtails school.',
      `I learned "${ title }" in Longtails, unit ${ unit } of ${ UNIT_TITLES.length }. ` +
        'Short lessons where coins are the pets.'
    ]
  }
}

const rankWords = ({ rank }) => {
  const { name, from } = RANKS[rank]
  const last = RANKS.at(-1).from
  const done = from === last ? `all ${ last } lessons done` : `${ from } lessons done`

  return {
    title: `${ name }: ${ done }`,
    stat: `${ from } of ${ last }`,
    line: 'Short lessons on buying on a plan and reading risk.',
    posts: [
      `New rank in Longtails: ${ name }, ${ done }. Short lessons on buying on a plan ` +
        'and reading risk, with coins as little pets.',
      `I made ${ name } in the Longtails school: ${ done }. Each lesson is a few minutes, ` +
        'with coins as little pets.',
      `${ capitalOf(done) } in Longtails, so I am ${ name } now. I learn about plans and risk ` +
        'by looking after coins as pets.'
    ]
  }
}

const flameWords = ({ days }) => ({
  title: `${ days } day flame!`,
  stat: plural(days, 'day'),
  line: `${ days } days with at least one goal done.`,
  posts: [
    `${ days } day flame in Longtails: ${ days } days with at least one goal done. ` +
      'Coins are little pets here, and a few minutes a day teaches me to invest.',
    `I lit my Longtails flame on ${ days } days. A lesson, a check-up or a ` +
      'guess each day, with coins as pets.',
    `${ days } days of Longtails. A few minutes a day with coins as little pets ` +
      'adds up.'
  ]
})

const weekTestWords = ({ week, right, of }) => {
  const grade = WEEK_TEST_WORDS.grades[weekGradeOf(right, of).grade]

  return {
    title: `Week ${ week } test: ${ right } of ${ of }`,
    stat: `${ right } of ${ of }`,
    line: `${ grade }. A test on all I learned.`,
    posts: [
      `Week ${ week } test in Longtails: ${ right } of ${ of } right first time. ${ grade }.` +
        ' Short lessons on investing, with coins as pets.',
      `I got ${ right } of ${ of } on my week ${ week } test in Longtails. ${ grade }. ` +
        'It asks about everything I learned that week.',
      `${ right } of ${ of } on this week's Longtails test. ${ grade }. Coins are the pets, ` +
        'and the lessons are about them.'
    ]
  }
}

const guessesLineOf = ({ right, total, flat }) => {
  return `Guesses: ${ right } of ${ total } right. Always saying flat got ${ flat }.`
}

const weekRowsOf = ({ total, planRounds, passed, months, fed = 0, ...counts }) => [
  total > 0 && guessesLineOf({ total, ...counts }),
  planRounds > 0 && `Beat the plan: ${ plural(planRounds, 'round') }.`,
  fed > 0 && `Meals fed: ${ fed }.`,
  passed > 0 && `Lessons and practice: ${ plural(passed, 'round') } passed.`,
  months > 0 && `Month ladder: ${ months } cleared.`
].filter(Boolean)

// The week's line: its first part that happened, and what that part shows, from the game's own
// week lessons (game/words.js WEEK_WORDS.lessons). A week of none of them gets the plain last row.
const WEEK_LINES = [
  {
    isMatch: ({ total }) => total > 0,
    line: (card) => `${ guessesLineOf(card) } Nobody knows the next day's move.`
  },
  {
    isMatch: ({ planRounds }) => planRounds > 0,
    line: ({ planRounds }) => `Beat the plan: ${ plural(planRounds, 'round') }. A few rounds ` +
      'can go either way by luck.'
  },
  {
    isMatch: ({ fed = 0 }) => fed > 0,
    line: ({ fed }) => `Meals fed: ${ fed }. A meal plan gets more coins when the price is low. ` +
      'It does not stop a fall.'
  },
  {
    isMatch: ({ months }) => months > 0,
    line: ({ months }) => `Month ladder: ${ months } cleared. Each made-up month shows one true ` +
      'thing about a plan.'
  },
  {
    isMatch: ({ passed }) => passed > 0,
    line: ({ passed }) => `Lessons and practice: ${ plural(passed, 'round') } passed.`
  },
  { isMatch: always, line: () => 'A week of looking after coins as pets.' }
]

const weekLineOf = (card) => WEEK_LINES.find((row) => row.isMatch(card)).line(card)

const weekWords = (card) => {
  const days = `${ card.playDays } of 7 days`
  const line = weekLineOf(card)

  return {
    title: 'My week in Longtails',
    stat: days,
    line,
    rows: weekRowsOf(card).filter((row) => !line.startsWith(row)),
    posts: [
      `My week in Longtails: played ${ days }. ${ line }`,
      `I played Longtails ${ days } this week. ${ line }`,
      `This week in Longtails, ${ days } with coins as pets. ${ line }`
    ]
  }
}

const monthWords = ({ month: key }) => {
  const month = monthOf(key)
  const number = monthNumberOf(key)

  return {
    title: `Cleared: ${ month.name }`,
    stat: `Month ${ number }`,
    line: month.lesson,
    badge: { stamp: key },
    posts: [
      `I cleared month ${ number } of the Longtails ladder, ${ month.name }, and won ` +
        `${ month.reward }. ${ month.lesson }`,
      `Month ${ number } of the Longtails ladder: ${ month.name }. ${ month.lesson }`,
      `${ month.name } is cleared in Longtails. ${ month.lesson }`
    ]
  }
}

const LADDER_PRIZES = [
  {
    prize: 'the calendar hat',
    line: 'Every pet gets the calendar hat.',
    wear: 'calendarHat'
  },
  {
    prize: 'the sundial',
    line: 'A sundial for the habitat.',
    badge: { thing: 'sundial' }
  }
]

const ladderWords = ({ ladder }) => {
  const { prize, line, wear = null, badge = null } = LADDER_PRIZES[ladder - 1]
  const months = ladder * LADDER_SIZE
  const name = ladder === 1 ? 'Month ladder' : 'Month ladder 2'

  return {
    title: `${ name } cleared`,
    stat: `${ months } of ${ months }`,
    line,
    wear,
    badge,
    posts: [
      `I cleared the ${ name.toLowerCase() } in Longtails, all six months, and won ${ prize }. ` +
        'Made-up months that each show one true thing about buying on a plan.',
      `All six months of the Longtails ${ name.toLowerCase() } cleared, and I won ${ prize }. ` +
        'Each month shows one true thing about a plan.',
      `I played through the ${ name.toLowerCase() } in Longtails: six made-up months, six ` +
        `lessons about buying on a plan, and ${ prize }.`
    ]
  }
}

const PLAN_TITLES = {
  won: (percent) => `I paid ${ percent } less per coin than the plan`,
  lost: (percent) => `I paid ${ percent } more per coin than the plan`,
  tie: () => 'The plan and I paid the same per coin'
}

const LUCK_LINE = 'One round can go either way by luck.'

const planWords = ({ outcome, by }) => {
  const percent = gapPercentOf(by / 1000)
  const title = PLAN_TITLES[outcome](percent)

  return {
    title: 'Me vs the plan',
    stat: PLAN_STAT[outcome](percent),
    tone: outcome,
    line: `${ title }. ${ LUCK_LINE }`,
    posts: [
      `${ title }, in a round of Beat the plan on Longtails. ${ LUCK_LINE } Try it on a ` +
        'month of prices.',
      `Beat the plan in Longtails. ${ title }. ${ LUCK_LINE }`,
      `I played a month of prices against a steady plan in Longtails. ${ title }. ` +
        `${ LUCK_LINE }`
    ]
  }
}

// The game has no number for how far a coin fell, so `down` is never printed. The field stays in
// the code, so links made with a number still open.
const GHOST_LINE = 'Nobody trades it any more.'

const ghostWords = (card, name) => {
  const rip = name ? `RIP ${ name }` : 'RIP, little ghost'

  return {
    title: rip,
    stat: 'Ghost',
    line: GHOST_LINE,
    posts: [
      `${ rip }. ${ GHOST_LINE } Now a ghost in my Longtails graveyard.`,
      `${ rip }. ${ GHOST_LINE } It rests in the graveyard of my Longtails habitat now.`,
      `I have a new ghost in Longtails. ${ GHOST_LINE } ${ rip }.`
    ]
  }
}

const checkupsOf = (count) => (count === 1 ? '1 check-up' : `${ formatCount(count) } check-ups`)

// The habitat card sells the game to someone who has never seen it: what you do in it, not how
// one pet is doing today. A code still carries its pet's need and health; the card no longer
// prints them. Short enough for one line each on the 1200 by 630 picture.
const HABITAT_POINTS = [
  'Daily check-ups on live data',
  'One-minute investing lessons',
  'Beat the plan: a DCA game'
]

const HABITAT_PITCH = 'Daily check-ups, short lessons and a DCA game.'

// The header's own counts (HabitatHeader worthText): the pets with a price today, the ones
// nobody traded today, the ones the player likely can't sell, then the pets that need a look as
// lookCountOf splits them, and the ghosts. A code from before the tail fields has none of the
// three middle ones.
//
// A habitat of popular coins or of the sample's pets holds pretend bags, so it never says "my":
// its words are their own.
const HABITAT_SAYS = {
  mine: {
    title: 'My Longtails habitat',
    cantSell: 'I likely can\'t sell',
    postsOf: (counts) => [
      `My Longtails habitat today: ${ counts }. ${ HABITAT_PITCH }`,
      `My coin pets in Longtails: ${ counts }. ${ HABITAT_PITCH }`,
      `In my Longtails habitat: ${ counts }. ${ HABITAT_PITCH }`
    ]
  },
  popular: {
    title: 'Popular coins as pets',
    cantSell: 'likely hard to sell',
    postsOf: (counts) => [
      `Popular coins in Longtails: ${ counts }. ${ HABITAT_PITCH }`,
      `Longtails, popular coins: ${ counts }. ${ HABITAT_PITCH }`,
      `Popular Longtails pets: ${ counts }. ${ HABITAT_PITCH }`
    ]
  },
  sample: {
    title: 'A sample Longtails habitat',
    cantSell: 'likely hard to sell',
    postsOf: (counts) => [
      `The Longtails sample habitat: ${ counts }. ${ HABITAT_PITCH }`,
      `Sample pets in Longtails: ${ counts }. ${ HABITAT_PITCH }`,
      `Longtails, sample habitat: ${ counts }. ${ HABITAT_PITCH }`
    ]
  }
}

const habitatSaysOf = (card) => {
  if (card.popular) return HABITAT_SAYS.popular

  return card.pet?.sample ? HABITAT_SAYS.sample : HABITAT_SAYS.mine
}

const habitatWords = (card) => {
  const { pets, unwell, ghosts, checkups = 0, untraded = 0, cantSell = 0 } = card
  const says = habitatSaysOf(card)
  const traded = Math.max(0, pets - untraded)

  const counts = [
    plural(traded, 'pet'),
    untraded > 0 && `plus ${ formatCount(untraded) } not traded today`,
    cantSell > 0 && `plus ${ formatCount(cantSell) } ${ says.cantSell }`,
    checkups > 0 && checkupsOf(checkups),
    unwell > 0 && `${ formatCount(unwell) } unwell`,
    ghosts > 0 && plural(ghosts, 'ghost')
  ].filter(Boolean).join(', ')

  return {
    title: says.title,
    stat: plural(traded, 'pet'),
    line: '',
    points: HABITAT_POINTS,
    posts: says.postsOf(counts)
  }
}

const badgeWords = ({ badge: key }) => {
  const badge = badgeOf(key)

  return {
    title: 'I earned an achievement',
    stat: badge.name,
    line: badge.did,
    bigBadge: { badge: key },
    posts: [
      `New achievement in Longtails: ${ badge.name }. ${ badge.did } ` +
        'Coins are little pets here, and I learn to invest by looking after them.',
      `I earned the ${ badge.name } achievement in Longtails. ${ badge.did }`,
      `${ badge.did } That got me the ${ badge.name } achievement in Longtails, where ` +
        'coins are little pets.'
    ]
  }
}

// What a visiting pet brings. Fixed here, not in the link, so a link cannot ask for more.
export const VISIT_TREATS = 3

const visitWords = (card, name) => {
  const myPet = name ? `My pet ${ name }` : 'My pet'
  const title = name
    ? `${ name } came to visit and brought ${ VISIT_TREATS } treats`
    : `A pet came to visit with ${ VISIT_TREATS } treats`

  return {
    title,
    stat: `${ VISIT_TREATS } treats`,
    line: 'Let it in, and it stays in your habitat for a day.',
    posts: [
      `${ myPet } wants to visit your Longtails habitat, with ${ VISIT_TREATS } treats. ` +
        'Will you let it in?',
      `I am sending ${ myPet.charAt(0).toLowerCase() }${ myPet.slice(1) } to visit you in ` +
        `Longtails. It brings ${ VISIT_TREATS } treats and stays a day.`,
      `Knock knock. ${ myPet } is at your door in Longtails with ${ VISIT_TREATS } treats.`
    ]
  }
}

const thanksWords = (card, name) => {
  const who = name ?? 'Your pet'

  return {
    title: `${ who } is home with a postcard`,
    stat: 'Postcard',
    line: 'A friend let it in and sent it back with thanks.',
    posts: [
      `Thanks for the visit! ${ who } is on its way home with a postcard from my Longtails ` +
        'habitat.',
      `I let ${ who === 'Your pet' ? 'your pet' : who } in for a day in Longtails. It is going ` +
        'home with a postcard from me.',
      `${ who } had a nice day in my Longtails habitat. Here is a postcard to take home.`
    ]
  }
}

const isThanksSound = ({ to, from }) => to !== from

/**
 * The card kinds. `code` is the kind's number in a share code: never change or reuse one.
 * `fields` are read and written in this order. `isSound` ties fields together. `wordsOf(card,
 * name)` gives { title, stat, line, posts, rows?, chips?, points?, badge?, bigBadge?, wear?,
 * tone?, squares? }: `posts` are three wordings of the X text, each 200 characters or less as X
 * counts them (links.js xLengthOf; share/cards.test.js checks every one at its longest). links.js
 * picks one by the card's code, so a card keeps its text. `points` are drawn in place of an empty
 * line. `bigBadge` is drawn large in place of the pet. `tone` ('won', 'lost', 'tie') colours a
 * result apart. `squares` are a daily month's buying days, 30 true or false.
 */
export const KINDS = [
  {
    kind: 'level',
    code: 1,
    fields: [PET_FIELD],
    isSound: isLeveled,
    wordsOf: levelWords
  },
  {
    kind: 'unit',
    code: 2,
    fields: [['unit', int(1, UNIT_TITLES.length)], PET_FIELD],
    isSound: always,
    wordsOf: unitWords
  },
  {
    kind: 'rank',
    code: 3,
    fields: [['rank', int(1, RANKS.length - 1)], PET_FIELD],
    isSound: always,
    wordsOf: rankWords
  },
  {
    kind: 'flame',
    code: 4,
    fields: [['days', pick(FLAME_DAYS)], PET_FIELD],
    isSound: always,
    wordsOf: flameWords
  },
  {
    kind: 'weekTest',
    code: 5,
    fields: [['week', int(1, 999)], ['right', int(0, 8)], ['of', int(1, 8)], PET_FIELD],
    isSound: isFair,
    wordsOf: weekTestWords
  },
  {
    kind: 'week',
    code: 6,
    fields: [
      ['playDays', int(1, 7)],
      ['right', int(0, 999)],
      ['total', int(0, 999)],
      ['flat', int(0, 999)],
      ['planRounds', int(0, 999)],
      ['passed', int(0, 999)],
      ['months', int(0, MONTH_KEYS.length)],
      PET_FIELD,
      ['fed', tail(int(0, 999), 0)]
    ],
    isSound: isWeekSound,
    wordsOf: weekWords
  },
  {
    kind: 'month',
    code: 7,
    fields: [['month', pick(MONTH_KEYS)], PET_FIELD],
    isSound: always,
    wordsOf: monthWords
  },
  {
    kind: 'ladder',
    code: 8,
    fields: [['ladder', int(1, LADDER_PRIZES.length)], PET_FIELD],
    isSound: always,
    wordsOf: ladderWords
  },
  {
    kind: 'plan',
    code: 9,
    fields: [['outcome', pick(PLAN_OUTCOMES)], ['by', int(0, 9999)], PET_FIELD],
    isSound: isPlanSound,
    wordsOf: planWords
  },
  {
    kind: 'ghost',
    code: 10,
    fields: [['down', maybe(int(0, 100))], PET_FIELD],
    isSound: isGhostPet,
    wordsOf: ghostWords
  },
  {
    kind: 'habitat',
    code: 11,
    fields: [
      ['pets', int(0, 9999)],
      ['unwell', int(0, 9999)],
      ['ghosts', int(0, 9999)],
      ['need', pick(NEED_KEYS)],
      ['health', maybe(int(0, 100))],
      PET_FIELD,
      ['wallet', maybe(ADDRESS)],
      ['checkups', tail(int(0, 9999), 0)],
      ['untraded', tail(int(0, 9999), 0)],
      ['cantSell', tail(int(0, 9999), 0)],
      ['others', tail(list(SMALL_PET, HABITAT_OTHERS), [])],
      ['popular', tail(pick([false, true]), false)]
    ],
    isSound: isHabitatSound,
    wordsOf: habitatWords
  },
  {
    kind: 'badge',
    code: 12,
    fields: [['badge', pick(BADGE_KEYS)]],
    isSound: always,
    wordsOf: badgeWords
  },
  {
    kind: 'duel',
    code: 13,
    fields: [
      ['month', pick(MONTH_KEYS)],
      ['price', PRICE],
      ['paid', PRICE],
      ['fed', int(1, 10)],
      ['buys', tail(maybe(BUYS), null)],
      ['pet', tail(maybe(PET), null)]
    ],
    isSound: isDuelSound,
    wordsOf: duelWords
  },
  {
    kind: 'visit',
    code: 14,
    fields: [PET_FIELD, ['from', PLAYER_ID]],
    isSound: always,
    wordsOf: visitWords
  },
  {
    kind: 'thanks',
    code: 15,
    fields: [PET_FIELD, ['to', PLAYER_ID], ['from', PLAYER_ID]],
    isSound: isThanksSound,
    wordsOf: thanksWords
  },
  {
    kind: 'answer',
    code: 16,
    fields: [
      ['month', pick(MONTH_KEYS)],
      ['price', PRICE],
      ['paid', PRICE],
      ['fed', int(1, 10)],
      ['buys', maybe(BUYS)],
      ['backPaid', PRICE],
      ['backFed', int(1, 10)],
      ['backBuys', BUYS],
      ['pet', maybe(PET)]
    ],
    isSound: isAnswerSound,
    wordsOf: answerWords
  },
  {
    kind: 'daily',
    code: 17,
    fields: [
      ['number', int(1, 99999)],
      ['paid', PRICE],
      ['planPaid', PRICE],
      ['buys', BUYS],
      ['pet', maybe(PET)]
    ],
    isSound: isDailySound,
    wordsOf: dailyWords
  },
  {
    kind: 'dailyAnswer',
    code: 18,
    fields: [
      ['number', int(1, 99999)],
      ['paid', PRICE],
      ['planPaid', PRICE],
      ['buys', BUYS],
      ['backPaid', PRICE],
      ['backBuys', BUYS],
      ['pet', maybe(PET)]
    ],
    isSound: isDailyAnswerSound,
    wordsOf: dailyAnswerWords
  }
]

export const KIND_KEYS = KINDS.map((row) => row.kind)

export const kindRowOf = (kind) => KINDS.find((row) => row.kind === kind) ?? null

export const kindRowOfCode = (code) => KINDS.find((row) => row.code === code) ?? null
