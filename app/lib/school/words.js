import { formatCount, plural } from '@/app/lib/format'
import { GHOST_LIQUIDITY_BELOW } from '@/app/lib/pet/engine/thresholds'

// Every sentence of the school, in path order, so it can be read top to bottom.
//
// The rules for these words:
// - True and careful. They explain what a number means and why it matters. They never say what
//   to buy or sell.
// - Plain and short. A word that needs explaining gets explained ("liquidity" is the money
//   waiting in its pools).
// - A red day is the market, never the player's fault.
// - Never that a plan beats guessing most of the time: on falling coins, waiting often wins.
//   What is always true: same dollars each time pays, before fees, at or under the plain average
//   of the prices, nobody knows the best day ahead, and a plan does not stop a coin from falling.
// - Each `why` names the real numbers it rests on.
//
// A true or false question that would always have the same answer also has an `opposite`: the
// same idea said the other way round, so a replay flips the answer and not the lesson.
//
// Numbers arrive already formatted ('$1.2M', '+12%', '$0.62'). `name` is the coin's ticker.
//
// A `voice` is the same question in the pet's own words, for when the pet asks it about itself
// (the pet quiz). Same numbers, same answer.

const listOf = (lines) => `${ lines.join(', ') }.`

// `about` when real dollars were rounded for a sum (from $10 up): "worth about $680".
const aboutWord = (about) => (about ? 'about ' : '')

// '-14%' as 'down 14%', '+38%' as 'up 38%'.
const movedWords = (change) => {
  const isDown = change.startsWith('-')

  return `${ isDown ? 'down' : 'up' } ${ change.replace(/^[+-]/, '') }`
}

// A pet that wants a check-up asks about three of its check-up rows, a kind a day (petQuiz.js).
// Its bubble says a line that names no problem until the question is answered.
export const CHECKUP_QUIZ = {
  prompts: {
    problem: 'Which of these is my problem?',
    notProblem: 'Which of these is NOT my problem?',
    healthUp: 'Which of these numbers would have to change for my health to go up?',
    sellToday: 'If you sold me today, which of these would get in the way?',
    mostCost: 'Which of these costs me the most health?'
  },
  why: {
    notProblem: ({ explanation }) => {
      return `${ explanation } The other two are warning signs in my check-up.`
    },
    healthUp: ({ explanation, points }) => {
      return `${ explanation } It costs me ${ points } health points. The other two cost nothing.`
    },
    sellToday: ({ explanation }) => `${ explanation } The other two look fine.`,
    mostCost: ({ explanation, points }) => {
      return `${ explanation } It costs me ${ points } health points, more than the other two.`
    }
  },
  bubbles: [
    'I feel off. Check me?',
    'Something is wrong. Check me?',
    'Not myself today. Check me?'
  ]
}

export const UNIT_TITLES = [
  'Read your pet',
  'Buying well',
  'Can you get out?',
  'Selling well',
  'Staying calm',
  'Costs and traps',
  'The long game'
]

export const RANK_NAMES = [
  'Rookie',
  'Helper',
  'Keeper',
  'Ranger',
  'Expert',
  'Master',
  'Legend',
  'Sage'
]

// A miss comes back once as `retry`: about other pets or numbers when the maker can, else the
// same question flagged `same`, with this line. A pick or a choice that is `same` should not
// come back at all: the same pets in another order is no new try.
export const RETRY_SAME_LINE = 'Same question as before, a second look.'

// A round after a stopped one asks other numbers where it can. A question it could not change
// is flagged `repeat`, with this line, so the screen never claims new numbers for it.
export const REPEAT_LINE = 'You saw this one last round. Same numbers, a second look.'

// The "Try again" screen, true whatever the next round could change.
export const TRY_AGAIN_LINE = 'Mistakes are how it sticks. Other pets and numbers where they fit.'

// A star earned by coming back on another day, said when it lands.
export const newStarLine = ({ title, stars, of }) => {
  return `New star for ${ title }: ${ stars } of ${ of }.`
}

// A lesson or practice round with too many first tries wrong: "Not yet. 3 of 6 right. Try
// again?". Without the round's size, "Not yet. Try again?". A round that stopped at the wrong
// answer too many, a retry's included: "Not yet. You had 3 wrong answers, so the round stopped.
// Try again?"
export const notPassedLine = ({ right, of, misses = null, stopped = false }) => {
  if (stopped && Number.isFinite(misses)) {
    return `Not yet. You had ${ misses } wrong answers, so the round stopped. Try again?`
  }

  return of === null ? 'Not yet. Try again?' : `Not yet. ${ right } of ${ of } right. Try again?`
}

// Why a passed practice round paid no treat of its own, with the rule in it.
export const PRACTICE_UNPAID_LINES = {
  today: 'Practice pays 1 treat once a day, and today\'s is already paid.',
  mistakes: 'Practice pays 1 treat only for a round with no wrong answers.'
}

const ORDINAL_ENDS = { 1: 'st', 2: 'nd', 3: 'rd' }

// 1st, 2nd, 3rd, 4th .. 11th, 12th, 13th .. 21st.
const ordinalOf = (count) => {
  const teen = count % 100 >= 11 && count % 100 <= 13

  return `${ count }${ teen ? 'th' : ORDINAL_ENDS[count % 10] ?? 'th' }`
}

const soonestOf = (inDays) => (inDays === 1 ? 'tomorrow' : `in ${ inDays } days`)

/**
 * When a lesson's next star can come. Played today: "Star 2 comes on the 3rd day you play this
 * lesson, so tomorrow at the soonest." Not played today: "Star 3 comes on the 10th day you play
 * this lesson. Play today and it can come in 6 days.", or "A round today earns star 2."
 * @param {{ star: number, needDays: number, inDays: number, playedToday: boolean }} numbers
 */
export const nextStarLine = ({ star, needDays, inDays, playedToday }) => {
  const comes = `Star ${ star } comes on the ${ ordinalOf(needDays) } day you play this lesson`
  if (playedToday) return `${ comes }, so ${ soonestOf(inDays) } at the soonest.`
  if (inDays === 0) return `A round today earns star ${ star }.`

  return `${ comes }. Play today and it can come ${ soonestOf(inDays) }.`
}

export const TRUE_FALSE = { true: 'True', false: 'False' }

// A chart question's why: the day and its move, then the runner-up, so the gap can be seen.
const chartNextLine = (next) => (next ? ` Next was ${ next.date }: ${ next.change }.` : '')

// The faces, as the pets wear them.
export const FACE_WORDS = {
  ecstatic: 'Dancing',
  happy: 'Smiling',
  calm: 'Calm',
  worried: 'Worried',
  sad: 'Crying',
  devastated: 'Bawling'
}

// Unit 1: Read your pet

export const MOOD = {
  title: 'Mood',
  idea: ({ name, change }) => {
    return 'The face shows the last 24 hours, and small coins need bigger moves for the same ' +
      `face. ${ name } is ${ change } in 24 hours.`
  },
  didBetter: {
    prompt: 'Which one did better in the last 24 hours? Read their faces.',
    why: ({ lines }) => listOf(lines)
  },
  pastDidBetter: {
    prompt: ({ date }) => `Which one did best on ${ date }? Work it out from its prices that day.`,
    note: ({ before, now }) => `${ before } to ${ now }`,
    line: ({ name, before, now, change }) => `${ name }: ${ before } to ${ now }, ${ change }`,
    why: ({ lines }) => `${ listOf(lines) } A move is a share of the price, not its dollars.`
  },
  movedMore: {
    prompt: 'Which one moved more in the last 24 hours, up or down? Read their faces.',
    why: ({ lines }) => listOf(lines)
  },
  betterDay: {
    prompt: ({ name, other }) => `Who had the better day, ${ name } or ${ other }? Read their faces.`,
    voice: ({ other }) => `Who had the better day, me or ${ other }? Read our faces.`,
    why: ({ lines }) => `${ listOf(lines) } The happier face had the better day.`
  },
  faceOrder: {
    prompt: 'Put them in order by their last 24 hours, the best first. Read their faces.',
    why: ({ lines }) => `${ listOf(lines) } The happier the face, the better the last 24 hours.`
  },
  chartBest: {
    prompt: ({ name, days }) => {
      return `The line is ${ name }'s price over its last ${ days } days. Tap its best day: ` +
        'the one it rose the most.'
    },
    voice: ({ days }) => {
      return `The line is my price over my last ${ days } days. Tap my best day: the one I rose ` +
        'the most.'
    },
    why: ({ name, date, size, next }) => {
      return `${ date }: ${ name } rose ${ size }, the steepest step up on the chart.` +
        `${ chartNextLine(next) } A face shows one day. The line shows them in a row.`
    }
  },
  isUp: {
    prompt: ({ name }) => `${ name } costs more now than 24 hours ago.`,
    why: ({ name, change }) => `${ name } is ${ change } in the last 24 hours.`
  },
  face: {
    prompt: ({ name, change }) => `${ name } is ${ change } in 24 hours. Which face does it wear?`,
    why: ({ name, change, face }) => `${ name } is ${ change }, so its face is ${ face }.`,
    whyBig: ({ name, change, face, cap, size, from, factor, counts }) => {
      return `${ name } is ${ change } and worth ${ cap }, ${ size }. Coins worth ${ from } or more ` +
        `move less, so the face counts the move as ${ change } ÷ ${ factor } = ${ counts }. Its ` +
        `face is ${ face }.`
    }
  },
  guessMove: {
    prompt: ({ name }) => `How much did ${ name }'s price move in the last 24 hours, in percent?`,
    clue: ({ before, now }) => `24 hours ago: ${ before }. Now: ${ now }.`,
    why: ({ name, before, now, change }) => {
      return `From ${ before } to ${ now } is ${ change }: ${ name } is ${ change } in the last 24 ` +
        'hours.'
    }
  },
  bigCoin: {
    prompt: ({ name, cap }) => {
      return `${ name } is worth ${ cap }. Next to a $5M coin, how much does a 5% move count on ` +
        'its face?'
    },
    voice: ({ cap }) => {
      return `I'm worth ${ cap }. Next to a $5M coin, how much does a 5% move count on my face?`
    },
    options: { more: 'More', less: 'Less', same: 'The same' },
    why: ({ name, cap, from, factor, counts }) => {
      return `Coins worth ${ from } or more tend to move less, so the face counts their moves for ` +
        `more. ${ name } is worth ${ cap }, so a 5% move counts as 5% ÷ ${ factor } = ${ counts }.`
    }
  }
}

export const ENERGY = {
  title: 'Energy',
  idea: ({ name, energy }) => {
    return 'Energy is how busy trading is next to a usual day, and asleep means under $1,000 ' +
      `traded. ${ name } has energy ${ energy }, where 50 is a usual day.`
  },
  moreMoney: {
    prompt: 'Which one had more money traded in the last 24 hours?',
    note: ({ count, each }) => `${ count } trades of about ${ each }`,
    why: ({ lines }) => listOf(lines),
    line: ({ name, usd }) => `${ name }: ${ usd } traded`,
    verdict: ({ name }) => `${ name } traded the most money: its trades times their size is the biggest.`
  },
  biggerTrades: {
    prompt: 'Whose trades were bigger on average in the last 24 hours?',
    note: ({ usd, count }) => `${ usd } traded in ${ count } trades`,
    why: ({ lines }) => listOf(lines),
    line: ({ name, each }) => `${ name }: about ${ each } a trade`,
    verdict: ({ name }) => `${ name } has the biggest trades: the most money traded for each trade.`
  },
  busyDay: {
    prompt: 'A coin traded 5 times its usual day today. What does that tell you?',
    options: {
      watched: 'More people are trading it, but not which way its price goes next',
      up: 'Its price is about to rise: that many buyers only turn up before a run',
      safe: 'It is safer to hold than yesterday, now that so many people want it'
    },
    why: () => {
      return 'Trading counts buys and sells alike. A busy day says people are paying attention, ' +
        'not which side wins.'
    }
  },
  usualDay: {
    prompt: ({ name, energy }) => `${ name }'s energy is ${ energy }. What does that tell you?`,
    voice: ({ energy }) => `My energy is ${ energy }. What does that tell you?`,
    options: {
      more: 'It trades more than on its usual day',
      less: 'It trades less than on its usual day',
      price: 'Its price went up'
    },
    why: ({ name, energyText }) => `${ name }: ${ energyText }`
  },
  perTrade: {
    prompt: ({ name, usd, count }) => {
      return `${ name } had ${ usd } traded in ${ count } trades. About how big was one trade?`
    },
    why: ({ usd, count, each }) => `${ usd } ÷ ${ count } trades = ${ each } a trade on average.`
  },
  howMuch: {
    prompt: ({ name, count, each }) => {
      return `${ name } had ${ count } trades of about ${ each } in the last 24 hours. About how ` +
        'much money traded in all?'
    },
    voice: ({ count, each }) => {
      return `I had ${ count } trades of about ${ each } in the last 24 hours. About how much ` +
        'money traded in all?'
    },
    why: ({ name, count, usd }) => `${ name }: ${ usd } traded in ${ count } trades.`
  },
  poolTurns: {
    prompt: ({ name, usd, pools }) => {
      return `${ name } had ${ usd } traded in the last 24 hours, and its pools hold ${ pools }. ` +
        'How many times over did the money in its pools trade?'
    },
    voice: ({ usd, pools }) => {
      return `I had ${ usd } traded in the last 24 hours, and my pools hold ${ pools }. How many ` +
        'times over did the money in my pools trade?'
    },
    times: (turns) => `${ turns } times`,
    why: ({ usd, pools, turns, guessed }) => {
      const sum = `${ usd } ÷ ${ pools } = ${ turns }.`

      return guessed
        ? `${ sum } With no usual day known yet, energy is guessed from this: the more times ` +
          'over its pools trade, the busier it is.'
        : `${ sum } Energy uses this only until a usual day is known.`
    }
  }
}

export const SIZE = {
  title: 'Size',
  whatCap: {
    prompt: 'What is a coin\'s market cap?',
    options: {
      cap: 'Its price times all the coins out',
      pools: 'The money waiting in its pools to trade',
      traded: 'The money traded in it today'
    },
    why: () => {
      return 'Market cap is price times coins out: what all the coins together are worth at ' +
        'today\'s price. The pools and the day\'s trading are other numbers.'
    }
  },
  toADollar: {
    prompt: 'A coin costs $0.001. Someone says it can easily reach $1. What would that take?',
    options: {
      cap: 'The whole coin worth 1,000 times what it is now',
      week: 'One good week of buyers, since cheap coins move fast',
      cheap: 'Nothing much: a cheap coin has more room to rise'
    },
    why: () => {
      return '$0.001 to $1 is 1,000 times the price. With the same coins out, all of them ' +
        'together must be worth 1,000 times more. A low price does not make that easier.'
    }
  },
  sameRise: {
    prompt: 'Two coins both rise 10% today. One is worth $5M, the other $5B. Whose worth grew by ' +
      'more dollars?',
    options: {
      big: 'The $5B coin\'s: 10% of it is far more dollars',
      small: 'The $5M coin\'s: small coins grow their worth faster',
      same: 'The same: both rose 10%, so both grew by the same'
    },
    why: () => {
      return 'A coin\'s worth is its price times the coins out. 10% of $5B is $500M, 10% of $5M ' +
        'is $500K: the same percent is far more dollars on a bigger coin.'
    }
  },
  supply: {
    prompt: 'A coin has 500M coins out. Its makers can put out 500M more later. If its worth ' +
      'in all stays the same, what happens to the price of one coin?',
    options: {
      halves: 'It halves: the same worth over twice the coins',
      same: 'Nothing: new coins do not touch the ones already out',
      doubles: 'It doubles: twice the coins make the coin twice as big'
    },
    why: () => {
      return 'Market cap is price times coins out. The same worth over twice the coins is ' +
        'half the price each. Not every coin has all its coins out yet.'
    }
  },
  note: ({ price, coins }) => `${ price } a coin, ${ coins } coins out`,
  idea: ({ name, cap }) => {
    return 'Market cap is one coin\'s price times the coins out, so a cheap coin can still be ' +
      `big. ${ name } is worth ${ cap }.`
  },
  bigger: {
    prompt: 'Which one is the bigger coin, worth more in all?',
    why: ({ lines }) => listOf(lines),
    line: ({ name, cap }) => `${ name }: ${ cap }`
  },
  smaller: {
    prompt: 'Which one is the smaller coin, worth less in all?',
    why: ({ lines }) => listOf(lines),
    line: ({ name, cap }) => `${ name }: ${ cap }`
  },
  capOrder: {
    prompt: 'Put them in order, the coin worth the most in all first. K is a thousand, M is a ' +
      'million, B is a billion.',
    note: ({ cap }) => `Worth ${ cap } in all`,
    line: ({ name, cap }) => `${ name }: ${ cap }`,
    why: ({ lines }) => `${ listOf(lines) } 1B is 1,000M, and 1M is 1,000K.`
  },
  overBillion: {
    prompt: ({ name, price, coins }) => {
      return `${ name } costs ${ price } a coin, with ${ coins } coins out. It is worth more than $1B.`
    },
    why: ({ name, cap }) => `${ name } is worth ${ cap }.`
  },
  worthMore: {
    prompt: ({ one, other }) => {
      return `${ one.name } costs ${ one.price } with ${ one.coins } coins out, ${ other.name } ` +
        `${ other.price } with ${ other.coins } out. ${ one.name } is worth more in all.`
    },
    why: ({ lines }) => listOf(lines)
  },
  million: {
    prompt: ({ name, price }) => `${ name } costs ${ price }. What would 1,000,000 of them be worth?`,
    voice: ({ price }) => `I cost ${ price }. What would 1,000,000 of me be worth?`,
    why: ({ price, total }) => {
      return `${ price } × 1,000,000 = ${ total }. Market cap works the same way: price times ` +
        'the coins out in the market.'
    }
  },
  cheapButBig: {
    prompt: 'Which one is the bigger coin? Look past the price of one coin.',
    why: ({ lines }) => `${ listOf(lines) } A low price does not make a coin small.`,
    line: ({ name, cap }) => `${ name }: ${ cap }`
  },
  capTimes: {
    prompt: ({ name, cap, verb, about = false }) => {
      return `${ name } is worth ${ aboutWord(about) }${ cap }. If its price ${ verb } and no new ` +
        'coins come out, what is it worth?'
    },
    why: ({ cap, much, total }) => {
      return `Market cap is price times coins. The same coins at ${ much } the price: ${ cap } ` +
        `becomes ${ total }.`
    }
  },
  howBig: {
    prompt: ({ name, price, coins }) => {
      return `${ name } costs ${ price } a coin, with ${ coins } coins out. About how much is it ` +
        'worth in all?'
    },
    voice: ({ price, coins }) => {
      return `I cost ${ price } a coin, with ${ coins } coins out. About how much am I worth in all?`
    },
    why: ({ name, cap }) => `${ name }'s market cap is ${ cap }.`
  }
}

// Unit 3: Can you get out? (the path plays Buying well, below, before it)

export const POOLS = {
  title: 'Pools',
  sheetSale: {
    prompt: ({ name, line, listed, about = false }) => {
      return `${ name }'s sheet says: "${ line }" The bag is listed at ${ aboutWord(about) }` +
        `${ listed }. About how many dollars would one sale fetch?`
    },
    why: ({ listed, fetches, fetched }) => {
      return `${ fetches } of ${ listed } is about ${ fetched }. The sheet says "about": real pools ` +
        'differ.'
    }
  },
  idea: ({ name, usd }) => {
    return 'Liquidity is the money in a coin\'s pools: the less there is, the more a sale moves ' +
      `it. ${ name } has ${ usd } in its pools.`
  },
  note: ({ usd }) => `${ usd } in its pools`,
  most: {
    prompt: 'The same big sale hits each of these. Which price holds up best?',
    why: ({ lines }) => listOf(lines),
    line: ({ name, usd }) => `${ name }: ${ usd } in its pools`,
    verdict: ({ name }) => `${ name } has the most money in its pools, so a sale moves it least.`
  },
  movedMost: {
    prompt: 'The same big sale hits each of these. Which price moves the most?',
    why: ({ lines }) => listOf(lines),
    line: ({ name, usd }) => `${ name }: ${ usd } in its pools`,
    verdict: ({ name }) => `${ name } has the least money in its pools, so a sale moves it most.`
  },
  sameSale: {
    prompt: ({ name, usd, other, otherUsd }) => {
      return `${ name } has ${ usd } in its pools and ${ other } has ${ otherUsd }. The same sale ` +
        `moves ${ name }'s price more.`
    },
    why: ({ lines }) => `${ lines.join(', ') }. The less money waiting, the more a sale moves it.`,
    line: ({ name, usd }) => `${ name }: ${ usd } in its pools`
  },
  saleShare: {
    prompt: ({ name, usd, sale }) => {
      return `${ name }'s pools hold ${ usd }. Someone sells ${ sale }. What share of the pools ` +
        'is that?'
    },
    why: ({ sale, usd, share }) => `${ sale } out of ${ usd } is ${ share }.`
  },
  yourBag: {
    prompt: ({ name, bag }) => {
      return `Your ${ name } is ${ bag } of the money in its pools. Is that a big bag next to ` +
        'the pools?'
    },
    voice: ({ bag }) => {
      return `Your bag of me is ${ bag } of the money in my pools. Is that a big bag next to my ` +
        'pools?'
    },
    options: {
      small: 'No: it can be sold without moving the price much',
      big: 'Yes: selling it would knock the price down a lot'
    },
    why: ({ bag }) => `Your bag is ${ bag } of its pools. Under 2% is small here, over 10% is big.`
  },
  change: {
    prompt: ({ name, change, price }) => {
      return `${ name }'s liquidity changed ${ change } lately, while its price only moved ` +
        `${ price }. What happened?`
    },
    options: {
      left: 'Money left its pools',
      came: 'Money came into its pools',
      price: 'Its price moved by that much'
    },
    why: ({ name, change, price, usd }) => {
      return `${ name }'s pools changed ${ change } and now hold ${ usd }. Its price only moved ` +
        `${ price }, so that was money coming or going, not the price.`
    }
  },
  halfCoin: {
    prompt: ({ name }) => {
      return `Half of ${ name }'s pools is ${ name } itself. If its price doubles and nobody adds ` +
        'or removes money, what happens to the pools\' dollar size?'
    },
    options: {
      grows: 'It grows, but by less than double',
      doubles: 'It doubles too',
      same: 'It stays the same: nobody added money'
    },
    why: ({ name, usd }) => {
      return `Half of the pools is ${ name }, and that half is worth more, so the pools grow with ` +
        'no new money: by up to half, as traders swap some coins out on the way up. ' +
        `${ name }'s pools hold ${ usd } now.`
    }
  }
}

export const HOLDERS = {
  title: 'Holders',
  idea: ({ name, share, watch, bad }) => {
    return 'When a few wallets own most of a coin, a few sellers can sink it. Over ' +
      `${ watch } in the top 10 is one to watch, over ${ bad } bad: ${ name }'s hold ${ share }.`
  },
  note: ({ share }) => `top 10 wallets hold ${ share }`,
  moreTop: {
    prompt: 'A few big wallets sell at once. Which one could they sink most easily?',
    why: ({ lines }) => listOf(lines),
    line: ({ name, share }) => `${ name }: ${ share } in the top 10 wallets`,
    verdict: ({ name }) => `${ name }'s top 10 wallets hold the most, so their sales hit it hardest.`
  },
  mostOutside: {
    prompt: 'Where do the wallets outside the top 10 hold the biggest share?',
    why: ({ lines }) => listOf(lines),
    line: ({ name, share }) => `${ name }: ${ share } in the top 10 wallets`,
    verdict: ({ name }) => `${ name }'s top 10 hold the least, so the other wallets hold the most.`
  },
  restMore: {
    prompt: ({ name, share }) => {
      return `The top 10 wallets hold ${ share } of ${ name }. All the other wallets together ` +
        'hold more than they do.'
    },
    why: ({ name, share, rest }) => {
      return `The top 10 wallets hold ${ share } of ${ name }, everyone else ${ rest }.`
    }
  },
  guessTop: {
    prompt: ({ name, cap, top }) => {
      return `${ name } is worth ${ cap }, and its top 10 wallets hold ${ top } of it. What share ` +
        'is that?'
    },
    why: ({ cap, top, share }) => `${ top } out of ${ cap } is about ${ share }.`
  },
  restHold: {
    prompt: ({ name, share }) => {
      return `The top 10 wallets hold ${ share } of ${ name }. How much do all the other wallets ` +
        'hold together?'
    },
    why: ({ share, rest }) => `100% - ${ share } = ${ rest }.`
  },
  fewSellers: {
    prompt: ({ name, share }) => {
      return `The top 10 wallets hold ${ share } of ${ name }. What could a few of them do?`
    },
    options: {
      sell: 'Sell and push the price down hard',
      steady: 'Keep the price steady, since they own so much',
      freeze: 'Freeze your coins'
    },
    why: ({ share }) => {
      return `With ${ share } in 10 wallets, a few sellers are a big part of all the coins. A big ` +
        'bag only keeps a price steady while it is held, and freezing coins takes a key.'
    }
  },
  verdict: {
    prompt: ({ name, share }) => {
      return `The top 10 wallets hold ${ share } of ${ name }. What does its check-up say about that?`
    },
    voice: ({ share }) => {
      return `My top 10 wallets hold ${ share } of me. What does my check-up say about that?`
    },
    options: {
      good: ({ watch }) => `Good: ${ watch } or under, under the watch line`,
      watch: ({ watch }) => `Watch: over ${ watch }, a few wallets could move the price`,
      bad: ({ bad }) => `Bad: over ${ bad }, a few wallets control most of it`
    },
    why: ({ name, share, watch, bad }) => {
      return `${ name }'s top 10 hold ${ share }. The check-up's lines: over ${ watch } is one to ` +
        `watch, over ${ bad } is bad.`
    }
  }
}

const keyWords = (isSet) => (isSet ? 'set' : 'not set')

export const KEYS = {
  title: 'Keys',
  idea: ({ name, mint, freeze }) => {
    return 'A mint key makes more coins and a freeze key can lock yours: check both on small ' +
      `coins. ${ name }: mint key ${ keyWords(mint) }, freeze key ${ keyWords(freeze) }.`
  },
  canMint: {
    prompt: ({ name, isSet }) => {
      return `${ name }'s mint key is ${ keyWords(isSet) }. Someone can still make more ${ name }.`
    },
    why: ({ name, isSet }) => `${ name }'s mint key is ${ keyWords(isSet) }.`
  },
  canFreeze: {
    prompt: ({ name, isSet, isOwn }) => {
      const where = isOwn ? 'your wallet' : 'a wallet that holds it'

      return `${ name }'s freeze key is ${ keyWords(isSet) }. Someone can freeze the ${ name } in ` +
        `${ where }.`
    },
    why: ({ name, isSet }) => `${ name }'s freeze key is ${ keyWords(isSet) }.`
  },
  whichFreeze: {
    prompt: 'Whose coins can still be frozen in a wallet that holds them?',
    why: ({ lines }) => listOf(lines),
    line: ({ name, isSet }) => `${ name }: freeze key ${ keyWords(isSet) }`,
    verdict: ({ name }) => `${ name } is the only one with a freeze key set, so its coins can be frozen.`
  },
  whichMint: {
    prompt: 'Which one can still have more coins made?',
    why: ({ lines }) => listOf(lines),
    line: ({ name, isSet }) => `${ name }: mint key ${ keyWords(isSet) }`,
    verdict: ({ name }) => `${ name } is the only one with a mint key set, so more can be made.`
  },

  // Both keys on every option, so the right one is read, not spotted as the odd note out.
  note: ({ mint, freeze }) => `mint key ${ keyWords(mint) }, freeze key ${ keyWords(freeze) }`,
  doubled: {
    prompt: ({ name, price }) => {
      return `${ name } costs ${ price }. If twice as many coins existed and all of them together ` +
        'were worth the same, what would one coin be worth?'
    },
    voice: ({ price }) => {
      return `I cost ${ price }. If twice as many of my coins existed and all of them together ` +
        'were worth the same, what would one be worth?'
    },
    why: ({ price, half }) => `The same worth over twice the coins: ${ price } ÷ 2 = ${ half }.`
  },
  bigKeys: {
    prompt: 'Some big coins keep a freeze key on purpose, to lock stolen coins. What does a set ' +
      'freeze key mean on a small coin?',
    options: {
      risk: 'Whoever holds it can lock your coins',
      safe: 'Nothing to worry about, big coins have one too',
      rise: 'Its price is about to rise'
    },
    why: () => {
      return 'On a big coin, the company that holds the key is known and says what it is for. On ' +
        'a small coin, someone you don\'t know holds it.'
    }
  },
  freezeMeans: {
    prompt: ({ name }) => {
      return name
        ? `${ name }'s freeze key is set. What can whoever holds it do?`
        : 'What can whoever holds a freeze key do?'
    },
    options: {
      lock: 'Stop the coins in your wallet from moving',
      mint: 'Make more coins and drop them in any wallet',
      take: 'Take the SOL in your wallet to pay for fees'
    },
    why: ({ name, isOwn }) => {
      const where = isOwn ? 'your wallet' : 'any wallet'
      const whose = name
        ? ` ${ name }'s is set, so whoever holds it can lock the ${ name } in ${ where }.`
        : ''

      return `A freeze key stops the coins in a wallet from moving.${ whose }`
    }
  }
}

// Unit 2: Buying well

export const AVERAGE = {
  title: 'Average price',
  whyUnder: {
    prompt: 'You buy the same $5 of a coin at two prices. Why is your average price under the ' +
      'plain middle of the two?',
    options: {
      more: 'The cheaper buy gets more coins, so it counts for more',
      fees: 'Fees are lower on the cheaper buy, so less is lost',
      later: 'The later price always counts for more in an average'
    },
    why: () => {
      return 'Your average is dollars over coins. The same $5 at the lower price buys more ' +
        'coins, so that price weighs more.'
    }
  },
  buyAfterFall: {
    prompt: 'A coin you hold fell 30% since you bought it. Buying more now lowers your average ' +
      'price. What is the trade-off?',
    options: {
      more: 'A lower average, but more of your money rides on the same coin',
      safer: 'A lower average, and the coin is now less likely to fall further',
      back: 'A lower average, so the coin has to come back up'
    },
    why: () => {
      return 'Buying lower does lower your average. It also puts more money on the same coin, ' +
        'and nothing about it makes a comeback more likely.'
    }
  },
  idea: ({ name, price, usd, coins }) => {
    return 'Your average price is dollars spent over coins bought, so cheap buys, with more ' +
      `coins, weigh more. ${ usd } of ${ name } at about ${ price } is ${ coins } coins.`
  },
  twoBuys: {
    prompt: ({ name, usd, first, second }) => {
      return `${ name } is about ${ first }. You buy ${ usd } of it at that price and ${ usd } ` +
        `more at ${ second }. What did one coin cost you on average?`
    },
    why: ({ spent, coins, average, middle }) => {
      return `${ spent } bought ${ coins } coins, and ${ spent } ÷ ${ coins } = ${ average }. The ` +
        'cheaper buy got more coins, so the average is under the plain average of the prices, ' +
        `${ middle }.`
    }
  },
  halfPrice: {
    prompt: ({ name, usd, first, second }) => {
      return `${ name } is about ${ first }. You buy ${ usd } of it at that price and ${ usd } ` +
        `more at ${ second }. What is your average price?`
    },
    why: ({ spent, coins, average }) => {
      return `${ spent } bought ${ coins } coins, and ${ spent } ÷ ${ coins } = ${ average }.`
    }
  },
  threeBuys: {
    prompt: ({ name, usd, first, prices }) => {
      return `${ name } is about ${ first }. You buy ${ usd } of it three times, at ${ prices }. ` +
        'What is your average price?'
    },
    why: ({ spent, coins, average }) => {
      return `${ spent } bought ${ coins } coins, and ${ spent } ÷ ${ coins } = ${ average }.`
    }
  },
  lower: {
    prompt: ({ name, usd, first }) => {
      return `You buy ${ usd } of ${ name } at about ${ first }, then ${ usd } more at a lower ` +
        `price. Your average is now below ${ first }.`
    },
    opposite: ({ name, usd, first }) => {
      return `You buy ${ usd } of ${ name } at about ${ first }, then ${ usd } more at a lower ` +
        `price. Your average is still ${ first } or more.`
    },
    why: ({ first, second, average }) => {
      return `Every coin from the cheaper buy cost less than ${ first }. Say the second buy was at ` +
        `${ second }: your average comes to ${ average }, under ${ first }.`
    }
  },
  middle: {
    prompt: ({ usd, first, second, middle }) => {
      return `You buy ${ usd } at about ${ first } and ${ usd } at ${ second }. Your average ` +
        `price is ${ middle }, right in the middle.`
    },
    opposite: ({ usd, first, second, middle }) => {
      return `You buy ${ usd } at about ${ first } and ${ usd } at ${ second }. Your average ` +
        `price is under ${ middle }, the middle of the two.`
    },
    why: ({ spent, coins, average }) => {
      return 'The cheaper buy got you more coins, so the average is ' +
        `${ spent } ÷ ${ coins } = ${ average }.`
    }
  },
  coinsGot: {
    prompt: ({ name, usd, first, second }) => {
      return `${ name } is about ${ first }. You spend ${ usd } on it at that price and ${ usd } ` +
        `when it costs ${ second }. How many coins do you get?`
    },
    why: ({ usd, first, second, firstCoins, secondCoins, coins }) => {
      return `${ usd } ÷ ${ first } = ${ firstCoins } and ${ usd } ÷ ${ second } = ` +
        `${ secondCoins }, so ${ coins } coins.`
    }
  }
}

export const DIPS = {
  title: 'Dips',
  idea: ({ name, change, health }) => {
    // `health` is null while the pet's check-up waits (the check-up asks what it costs), and
    // while it is not low.
    const healthWords = health === null ? '' : `, with health ${ health } out of 100`

    return 'A dip makes each meal buy more coins, but it can be the start of a longer fall. ' +
      `${ name } is ${ change } today${ healthWords }; here down 8% or more in a day is a dip, ` +
      'and 24% or more a crash.'
  },
  dayKind: {
    prompt: ({ name, change, cap, isBig }) => {
      const worth = isBig ? ` is worth ${ cap } and` : ''

      return `${ name }${ worth } is ${ change } in the last 24 hours. What kind of day is it?`
    },
    options: { none: 'No dip', dip: 'A dip', crash: 'A crash' },
    why: ({ name, change, cap, size, from, factor, counts, isBig }) => {
      const scaled = isBig
        ? ` and worth ${ cap }, ${ size }. Coins worth ${ from } or more move less, so the move ` +
          `counts as ${ change } ÷ ${ factor } = ${ counts }`
        : ''

      return `${ name } is ${ change }${ scaled }. Here down 8% or more is a dip, and down 24% or ` +
        'more is a crash. Nobody knows where a crash lands.'
    }
  },
  chartWorst: {
    prompt: ({ name, days }) => {
      return `The line is ${ name }'s price over its last ${ days } days. Tap the day it fell ` +
        'the most.'
    },
    voice: ({ days }) => {
      return `The line is my price over my last ${ days } days. Tap the day I fell the most.`
    },
    why: ({ name, date, size, next }) => {
      return `${ date }: ${ name } fell ${ size }, the steepest step down on the chart.` +
        `${ chartNextLine(next) } The steeper the step, the bigger the day's move.`
    }
  },
  fellMore: {
    prompt: 'Which one fell more in the last 24 hours? Read their faces: the sadder the face, ' +
      'the bigger the fall.',
    why: ({ lines }) => listOf(lines)
  },
  pastFellMore: {
    prompt: 'Each of these on its worst day of the last 30. Which one fell the most in that ' +
      'one day?',
    note: ({ date, before, now }) => `${ date }: ${ before } to ${ now }`,
    line: ({ name, date, before, now, change }) => {
      return `${ name } went from ${ before } to ${ now } on ${ date }, ${ change }`
    },
    why: ({ lines }) => `${ listOf(lines) } A fall is a share of the price, not its dollars.`
  },
  planOnDip: {
    prompt: 'A coin on your meal plan dips 20% the day before a meal. What does the plan do?',
    options: {
      buys: 'Buys the same dollars: more coins, and the coin may keep falling',
      waits: 'Waits: it holds off until the coin has found its bottom, then buys',
      skips: 'Skips the meal: it never buys while the coin is falling'
    },
    why: () => {
      return 'A plan buys the same dollars on its days, so after a dip it gets more coins. It ' +
        'does not know whether the dip is the bottom, and it does not stop a fall.'
    }
  },
  dipOrDrain: {
    prompt: 'Two coins are both down 20% today. One\'s pools are steady, the other\'s are ' +
      'draining. Which dip says more about the coin itself?',
    options: {
      drain: 'The draining one: money is leaving the coin, not just its price',
      steady: 'The steady one: its price fell with no money leaving, so the coin is to blame',
      same: 'Neither: a dip is a dip, whatever its pools are doing'
    },
    why: () => {
      return 'A dip with steady pools can be the whole market\'s mood. Draining pools mean money ' +
        'is leaving the coin, so it gets harder to sell and may keep falling.'
    }
  },
  moreCoins: {
    prompt: ({ name, before, now }) => {
      return `${ name } fell from about ${ before } to ${ now }. How many more coins does the ` +
        'same meal buy at the new price?'
    },
    why: ({ before, now, ratio, more }) => {
      return `${ before } ÷ ${ now } = ${ ratio }, so the same dollars buy ${ ratio } times the ` +
        `coins: ${ more } more.`
    }
  },
  pastMoreCoins: {
    prompt: ({ name, date, before, now }) => {
      return `On ${ date }, its worst day of the last 30, ${ name } fell from about ${ before } ` +
        `to ${ now }. How many more coins did the same meal buy after the fall?`
    },
    why: ({ before, now, ratio, more }) => {
      return `${ before } ÷ ${ now } = ${ ratio }, so the same dollars bought ${ ratio } times the ` +
        `coins: ${ more } more.`
    }
  },
  keepsFalling: {
    prompt: ({ name }) => {
      return `A plan that buys ${ name } every week keeps its coins from losing value if the ` +
        'price keeps falling.'
    },
    opposite: ({ name }) => {
      return `If ${ name } keeps falling, coins bought with a weekly plan lose value too.`
    },
    why: ({ name, price }) => {
      return 'Before fees, a plan only gets the average of its buying days, or a bit under. If ' +
        `${ name } keeps falling from ${ price }, every coin is worth less, bought with a plan ` +
        'or not.'
    }
  }
}

export const PLANS = {
  title: 'Plans',
  idea: ({ name, change }) => {
    return 'Before fees, a plan pays the average of its buying days, or a bit under. ' +
      `Nobody knew ahead that ${ name } would move ${ change } today.`
  },
  drainingPools: {
    prompt: 'A plan keeps buying a coin whose pools are draining: less and less money to trade ' +
      'it against. What does the plan do about it?',
    options: {
      nothing: 'Nothing: it keeps buying until you stop it',
      stops: 'It stops: a plan pauses by itself when money leaves',
      sells: 'It sells: it gets out of the coin before the pools dry up'
    },
    why: () => 'A plan only buys on its days. Watching the pools, and stopping it, is your job.'
  },
  bestWeek: {
    prompt: ({ name, usd, prices }) => {
      return `A plan buys ${ usd } of ${ name } each week. The prices were ${ prices }. Which ` +
        'week got the most coins?'
    },
    option: ({ week, price }) => `Week ${ week }: ${ price }`,
    why: ({ usd, low, high, lowCoins, highCoins }) => {
      return `${ usd } at ${ low } buys ${ lowCoins } coins, at ${ high } only ${ highCoins }.`
    }
  },

  // On the pet's own last 30 daily prices: three ways of spending the same $30.
  pickPlan: {
    prompt: ({ name, first, last, low, high }) => {
      return `In the last 30 days ${ name } went from ${ first } on day 1 to ${ last } on day 30, ` +
        `between ${ low } and ${ high }. Which way of spending $30 got the most coins?`
    },
    options: {
      first: 'All $30 on day 1',
      daily: '$1 a day for 30 days',
      last: 'All $30 on day 30'
    },
    why: ({ first, daily, last }) => {
      return `Before fees: all on day 1 got ${ first } coins, $1 a day ${ daily }, all on day 30 ` +
        `${ last }. Nobody could know that on day 1: the month had to happen first.`
    }
  },
  planAverage: {
    prompt: ({ name, usd, first, prices }) => {
      return `${ name } is about ${ first }. A plan buys ${ usd } of it four times, at ` +
        `${ prices }. What did a coin cost it on average?`
    },
    why: ({ spent, coins, average }) => {
      return `${ spent } bought ${ coins } coins, and ${ spent } ÷ ${ coins } = ${ average }.`
    }
  },
  lowBuysMore: {
    prompt: ({ name, usd }) => `With the same ${ usd } each time, a lower price buys more ${ name }.`,
    opposite: ({ name, usd }) => {
      return `With the same ${ usd } each time, a higher price buys more ${ name }.`
    },
    why: ({ usd, high, low, highCoins, lowCoins }) => {
      return `${ usd } buys ${ highCoins } coins at ${ high } and ${ lowCoins } at ${ low }.`
    }
  },
  belowMiddle: {
    prompt: 'Before fees, a plan that spends the same dollars each time can pay more per coin ' +
      'than the plain average of its prices.',
    opposite: 'Before fees, a plan that spends the same dollars each time never pays more per ' +
      'coin than the plain average of its prices.',
    why: ({ usd, spent, first, second, coins, average, middle }) => {
      return `Before fees, it never pays more. ${ usd } at ${ first } and ${ usd } at ` +
        `${ second } is ${ spent } for ${ coins } coins, so ${ average } a coin, under the plain average of ` +
        `${ middle }. The cheap buy gets more coins, so it pulls the average down more. Only ` +
        'equal prices make the two the same.'
    }
  },
  bestDay: {
    prompt: ({ name, change }) => {
      return `${ name } moved ${ change } in 24 hours. Who knows the best day to buy, ahead of time?`
    },
    options: {
      nobody: 'Nobody',
      chart: 'Anyone who watches the chart',
      holders: 'The biggest holders'
    },
    why: ({ name, change }) => {
      return `Nobody. ${ name }'s ${ change } was only known once the day was over. Nobody knows ` +
        'which way the next month goes. A plan does not have to guess.'
    }
  },
  swingsMore: {
    prompt: 'Which one swung more in the last 24 hours? Read their faces: the stronger the face, ' +
      'up or down, the bigger the move.',
    why: ({ lines }) => `${ lines.join(', ') }. The bigger the swings, the more one day matters.`
  },
  pastSwingsMore: {
    prompt: ({ date }) => {
      return `Which one swung more on ${ date }, up or down? Work it out from its prices that day.`
    },
    note: ({ before, now }) => `${ before } to ${ now }`,
    line: ({ name, before, now, change }) => `${ name }: ${ before } to ${ now }, ${ change }`,
    why: ({ lines }) => `${ lines.join(', ') }. The bigger the swings, the more one day matters.`
  },
  planCost: {
    // The first and last buying days are named, so there is one honest count of the buys.
    prompt: ({ name, amount, every, days }) => {
      return `A plan buys $${ amount } of ${ name } every ${ every } days, from day ${ every } to ` +
        `day ${ days }. How much does it spend?`
    },
    why: ({ amount, every, days, buys, total }) => {
      return `Day ${ every } to day ${ days } is ${ days } ÷ ${ every } = ${ buys } buys, and ` +
        `${ buys } × $${ amount } = $${ total }.`
    }
  },
  protects: {
    prompt: ({ name, state }) => {
      return `A plan bought ${ name } every week. ${ state } What did the plan protect against?`
    },
    options: {
      day: 'Putting it all in on one bad buying day',
      coin: 'The coin going to zero: buying on many days spreads that',
      both: 'Both: buying on many days spreads every risk'
    },
    why: ({ name, state }) => {
      return `A plan spreads the risk of a bad buying day, not the coin's own: every coin it ` +
        `bought is still ${ name }. ${ state }`
    }
  },
  spreadsZero: {
    prompt: ({ name, state }) => {
      return `${ state } A plan that buys ${ name } every week spreads the risk of ${ name } ` +
        'itself going to zero.'
    },
    opposite: ({ name, state }) => {
      return `${ state } If ${ name } went to zero, a plan that bought it every week would lose ` +
        'what it bought too.'
    },
    why: ({ name, state }) => {
      return `A plan spreads out the buying days, not the coin: every coin it bought is ${ name }. ` +
        `${ state }`
    }
  },

  // The coin's own risk, as the screen shows it.
  draining: ({ name, usd, change }) => {
    return `${ name }'s pools, the money people trade it against, hold ${ usd }, ${ change } lately.`
  },
  ghost: ({ name, usd }) => {
    return `${ name } is a ghost now: almost nothing trades, with ${ usd } left in its pools.`
  }
}

// Unit 4: Selling well

const holderWords = ({ name, value, isOwn, about = false }) => {
  return isOwn
    ? `Your ${ name } is worth ${ aboutWord(about) }${ value }.`
    : `Say you hold ${ value } of ${ name }.`
}

export const TRIMS = {
  title: 'Trims',
  tradeOff: {
    prompt: 'A coin you hold is up 80% this week. What does trimming a quarter of it give you, ' +
      'and what does it cost?',
    options: {
      both: 'Some money safe if it falls back, less gain if it keeps rising',
      free: 'Money safe from a fall, and it costs nothing if it keeps rising',
      more: 'More gain if it keeps rising, since the rest has room to run'
    },
    why: () => {
      return 'The quarter you take out is safe from a fall back. If the coin keeps rising, that ' +
        'quarter misses the rise. Nobody knows which comes next.'
    }
  },
  idea: ({ name, change }) => {
    return 'Trimming sells a little after a rise: less gain if it keeps rising, some saved if it ' +
      `falls. ${ name } is ${ change } in the last 24 hours.`
  },
  quarter: {
    prompt: (numbers) => `${ holderWords(numbers) } You trim a quarter. How much money comes out?`,
    why: ({ value, quarter, rest, name }) => {
      return `${ value } ÷ 4 = ${ quarter }, and ${ rest } stays in ${ name }.`
    }
  },
  keep: {
    prompt: ({ name, amount }) => `You hold ${ amount } ${ name } and trim 25%. How many do you keep?`,
    voice: ({ amount }) => `You hold ${ amount } of me and trim 25%. How many do you keep?`,
    why: ({ amount, kept }) => `${ amount } × 0.75 = ${ kept }.`
  },
  doubles: {
    prompt: (numbers) => {
      return `${ holderWords(numbers) } You trim a quarter, then it doubles. What you kept is ` +
        `now worth more than ${ numbers.value }.`
    },
    opposite: (numbers) => {
      return `${ holderWords(numbers) } You trim a quarter, then it doubles. What you kept is ` +
        `now worth less than ${ numbers.value }.`
    },
    why: ({ kept, moved }) => `You kept ${ kept }, and doubled that is ${ moved }.`
  },
  doublesCost: {
    prompt: (numbers) => {
      return `${ holderWords(numbers) } You trim a quarter, then it doubles. What do you end up ` +
        'with in all?'
    },
    why: ({ kept, moved, quarter, total, untrimmed }) => {
      return `${ kept } doubles to ${ moved }, plus the ${ quarter } you took out is ${ total }, ` +
        `against ${ untrimmed } without the trim. That is the cost of a trim when it keeps rising.`
    }
  },
  halves: {
    prompt: (numbers) => {
      return `${ holderWords(numbers) } You trim a quarter, then it halves. What do you end up ` +
        'with in all?'
    },
    why: ({ kept, moved, quarter, total, untrimmed }) => {
      return `${ kept } halves to ${ moved }, plus the ${ quarter } you took out is ${ total }, ` +
        `against ${ untrimmed } without the trim. That is what a trim saves when it falls.`
    }
  },
  roseMost: {
    // The words fit the faces shown: all up, all down, or some of each.
    prompt: ({ trend }) => ({
      up: 'Which one rose the most in the last 24 hours? Read their faces.',
      down: 'Which one fell the least in the last 24 hours? Read their faces.',
      mixed: 'Which one did best in the last 24 hours? Read their faces.'
    })[trend],
    why: ({ lines }) => listOf(lines)
  },
  whatsLeft: {
    prompt: (numbers) => {
      return `${ holderWords(numbers) } You sell 20%. How many dollars stay in ${ numbers.name }?`
    },
    why: ({ value, left }) => `${ value } × 0.8 = ${ left }.`
  }
}

const walletWords = (isOwn) => (isOwn ? 'your wallet' : 'this sample wallet')

// The same at the start of a sentence.
const walletStartWords = (isOwn) => (isOwn ? 'Your wallet' : 'This sample wallet')

export const TOO_BIG = {
  title: 'Too big',
  oneCoin: {
    prompt: 'One coin is 70% of a wallet. What does that mean for the wallet?',
    options: {
      most: 'A bad day for that coin is a bad day for most of the wallet',
      spread: 'The wallet is spread out, if it holds other coins',
      safer: 'That coin is safer because the wallet holds a lot of it'
    },
    why: () => {
      return 'With 70% in one coin, its moves are most of the wallet\'s moves, up and down. ' +
        'Holding a lot of a coin does not make it safer.'
    }
  },
  idea: ({ name, share, isOwn }) => {
    return 'When one coin is most of a wallet, its moves decide how the whole wallet does. ' +
      `${ name } is ${ share } of ${ walletWords(isOwn) }.`
  },
  guessShare: {
    prompt: ({ name, value, total, isOwn }) => {
      return `${ name } is ${ value } of ${ walletWords(isOwn) }, which is worth ${ total }. What ` +
        'share is that?'
    },
    why: ({ name, value, total, share }) => `${ name } is ${ value } of ${ total }: ${ share }.`
  },
  biggest: {
    prompt: ({ isOwn }) => {
      return `If each of these fell by half, which one would take the most dollars out of ` +
        `${ walletWords(isOwn) }?`
    },
    note: ({ value }) => `${ value } in the wallet`,
    why: ({ lines }) => listOf(lines),
    line: ({ name, value }) => `${ name }: ${ value }`
  },
  overHalf: {
    prompt: ({ name, value, total, isOwn }) => {
      return `${ name } is ${ value } of ${ walletWords(isOwn) }, which is worth ${ total }. It is ` +
        'more than half of it.'
    },
    why: ({ name, value, total, share }) => `${ name } is ${ value } of ${ total }: ${ share }.`
  },
  falls: {
    prompt: ({ name, share, isOwn }) => {
      return `${ name } is ${ share } of ${ walletWords(isOwn) }. If it falls 50% and nothing ` +
        'else moves, how much does the wallet fall?'
    },
    why: ({ share, drop }) => `Half of ${ share } is ${ drop }.`
  },
  doubles: {
    prompt: ({ name, value, total, isOwn }) => {
      return `${ walletStartWords(isOwn) } is worth ${ total }, and ${ name } is ${ value } of ` +
        `it. If ${ name } doubles and nothing else moves, what is the wallet worth?`
    },
    why: ({ total, value, sum }) => `${ total } + ${ value } = ${ sum }.`
  },
  smallest: {
    prompt: ({ name, value, total }) => {
      return `${ name } is ${ value } of a ${ total } wallet. If it went to zero, the wallet would ` +
        'fall by less than 1%.'
    },
    opposite: ({ name, value, total }) => {
      return `${ name } is ${ value } of a ${ total } wallet. If it went to zero, the wallet would ` +
        'fall by 1% or more.'
    },
    why: ({ name, share }) => `${ name } is ${ share } of the wallet.`
  }
}

// A token account holds this deposit, and closing it gives the deposit back.
export const ACCOUNT_DEPOSIT_SOL = '0.00203928'

// A coin from the wallet's pen, for the idea card: a copycat in New coins, a bag bigger than its
// pools in Slippage. "This wallet's", as in the Ghosts idea, so it reads right for the sample
// wallet too.
const penCopycatLine = ({ symbol, of }) => {
  return `This wallet's pen holds ${ symbol }: it uses ${ of }'s name at another address, so ` +
    `it is not the real ${ of }.`
}

const penStuckLine = ({ symbol }) => {
  return `This wallet's pen holds ${ symbol }: a bag bigger than all the money in its pools, so ` +
    'most of it could not be sold.'
}

export const GHOSTS = {
  title: 'Ghosts',
  restAll: {
    prompt: ({ ghosts, deposit }) => {
      return `You hold ${ ghosts } ghosts. Laying each one to rest gives back its ${ deposit } SOL ` +
        'deposit. About how much SOL comes back in all?'
    },
    why: ({ ghosts, deposit, total, solPrice, dollars }) => {
      const sum = `${ ghosts } × ${ deposit } = ${ total } SOL.`

      return solPrice === null
        ? sum
        : `${ sum } At today's SOL price, ${ total } × ${ solPrice } = ${ dollars }.`
    }
  },
  idea: ({ name, usd, ghosts = 0, coins = 0 }) => {
    const idea = 'A ghost can\'t be sold, but laying it to rest gives back the small SOL deposit ' +
      'it holds.'

    const count = coins >= ghosts && coins > 0
      ? `${ ghosts } of this wallet's ${ coins } coins are ghosts, like ${ name }.`
      : `This wallet holds ${ plural(ghosts, 'ghost') }, like ${ name }.`

    return `${ idea } ${ ghosts > 0 ? count : `${ name } has ${ usd } left in its pools.` }`
  },
  canSell: {
    prompt: ({ name, usd, trades }) => {
      return `${ name } has ${ usd } in its pools and ${ trades } trades in 24 hours. It can still be ` +
        'sold for a fair price today.'
    },
    opposite: ({ name, usd, trades }) => {
      return `${ name } has ${ usd } in its pools and ${ trades } trades in 24 hours. Nobody is there ` +
        'to buy it for a fair price today.'
    },
    why: ({ name, usd, trades }) => {
      return `${ name } has ${ usd } in its pools and ${ trades } trades in 24 hours.`
    }
  },
  nobody: {
    prompt: 'Which one has nobody left to sell to?',
    why: ({ lines }) => listOf(lines),
    line: ({ name, usd }) => `${ name }: ${ usd } in its pools`,
    verdict: ({ name }) => `${ name } is a ghost: nobody trades it, so nobody buys what you sell.`
  },
  getBack: {
    prompt: 'What do you get back when you lay a coin to rest?',
    options: {
      deposit: 'Its account\'s small SOL deposit',
      paid: 'What you paid for it, less the fees',
      nothing: 'Nothing at all: the coins are just gone'
    },
    why: () => `Each coin's account holds a ${ ACCOUNT_DEPOSIT_SOL } SOL deposit, and closing it ` +
      'gives that back.'
  },
  deadRule: {
    prompt: ({ name }) => {
      const line = formatCount(GHOST_LIQUIDITY_BELOW)

      return `${ name } is a ghost. Here a coin counts as dead when its pools hold under ` +
        `$${ line } and nobody traded it for a day.`
    },
    opposite: ({ name }) => {
      return `${ name } is a ghost. Here a coin only counts as dead once its pools hold exactly $0.`
    },
    why: ({ name, usd, trades }) => `${ name }: ${ usd } in its pools, ${ trades } trades in 24 hours.`
  },
  canYouSell: {
    prompt: ({ name, usd, trades }) => {
      return `${ name } has ${ usd } in its pools and ${ trades } trades in 24 hours. Could it ` +
        'still be sold?'
    },
    options: {
      yes: 'Yes: there are still people to sell to',
      no: 'Hardly: almost nobody is around to buy'
    },
    why: ({ name, usd, trades }) => `${ name }: ${ usd } in its pools, ${ trades } trades in 24 hours.`
  },
  depositSize: {
    prompt: 'About how much SOL comes back when you lay one coin to rest?',
    options: { small: '0.002 SOL', medium: '0.025 SOL', big: '0.25 SOL' },
    why: () => `The deposit is ${ ACCOUNT_DEPOSIT_SOL } SOL per coin account.`
  }
}

// Unit 5: Staying calm

export const COMEBACKS = {
  title: 'Comebacks',
  whyMore: {
    prompt: 'A coin falls 50%. Why does it take more than +50% to get back?',
    options: {
      smaller: 'The rise is a share of the smaller price',
      fees: 'Fees take a cut of every buy on the way back up',
      slow: 'Prices always rise slower than they fall'
    },
    why: () => {
      return 'After -50% the price is half what it was. +50% of that half only gets it to three ' +
        'quarters, so it takes +100% to get back.'
    }
  },
  holdOn: {
    prompt: 'A coin you hold is down 60%. You keep holding it, hoping it comes back. What is the ' +
      'trade-off?',
    options: {
      both: 'It may come back or fall further, and your money waits in it',
      always: 'None: coins like this always come back if you give them time',
      locked: 'None: a loss is not real until you sell, so holding costs nothing'
    },
    why: () => {
      return 'Nobody knows if a coin comes back. Holding keeps the chance of a rise and the risk ' +
        'of a further fall, and the money can\'t go anywhere else while it waits.'
    }
  },
  idea: ({ name, change, need }) => {
    return 'A fall needs a bigger rise to get back: down 50% needs up 100%. ' +
      `${ name } is ${ change } today and needs ${ need } to get back.`
  },
  backUp: {
    prompt: ({ name, change }) => {
      return `${ name } is ${ change } today. What rise takes it back to yesterday's price?`
    },
    voice: ({ change }) => `I'm ${ movedWords(change) } today. What rise gets me back?`,
    why: ({ name, before, now, need }) => {
      return `${ name } went from ${ before } to ${ now }. Back to ${ before } is ${ need }, ` +
        'because the rise starts from the lower price.'
    }
  },
  halfBack: {
    prompt: ({ name, price, fall, after }) => {
      return `${ name } costs ${ price }. If it fell ${ fall } to ${ after }, what rise would take ` +
        `it back to ${ price }?`
    },
    why: ({ price, after, need }) => `From ${ after } back to ${ price } is ${ need }.`
  },
  downUp: {
    prompt: ({ name, price, fall, rise }) => {
      return `${ name } costs ${ price }. It falls ${ fall }, then rises ${ rise }. It is back at ` +
        `${ price }.`
    },
    why: ({ price, fall, low, rise, end }) => {
      return `${ price } down ${ fall } is ${ low }, and ${ low } up ${ rise } is ${ end }.`
    }
  },
  shortBy: {
    prompt: ({ name, price, fall }) => {
      return `${ name } costs ${ price }. It falls ${ fall }, then rises ${ fall }. Where does it end?`
    },
    why: ({ price, fall, low, end }) => {
      return `Down ${ fall } is ${ low }. Up ${ fall } from ${ low } is ${ end }, short of ` +
        `${ price }: the rise is a share of a smaller price.`
    }
  },
  needsMost: {
    prompt: 'Which one needs the biggest rise to get back to yesterday\'s price? Read their faces.',
    why: ({ lines }) => listOf(lines),
    line: ({ name, face, change, need }) => `${ name } is ${ face }: ${ change }, needs ${ need }`
  },
  pastBackUp: {
    prompt: ({ name, date, fall }) => {
      return `On ${ date }, its worst day of the last 30, ${ name } fell ${ fall }. What rise did ` +
        'it need after that to get back?'
    },
    why: ({ name, change, left, need }) => {
      return `After ${ change }, ${ name } was at ${ left } of its price. Back up from there is ` +
        `${ need }, because the rise starts from the lower price.`
    }
  },
  pastNeedsMost: {
    prompt: 'Each of these on its worst day of the last 30. Which one needed the biggest rise ' +
      'to get back?',
    note: ({ date, change }) => `${ change } on ${ date }`,
    line: ({ name, date, change, need }) => `${ name }: ${ change } on ${ date }, needed ${ need }`,
    why: ({ lines }) => `${ listOf(lines) } The bigger the fall, the bigger the rise it needs.`
  },
  twoDays: {
    prompt: ({ name, change }) => {
      return `${ name } is ${ change } today. If it fell that much again tomorrow, how far below ` +
        'yesterday\'s price would it be?'
    },
    why: ({ left, below, twice }) => {
      return `Each fall leaves a share of what was left: ${ left } of yesterday's price, so ` +
        `${ below } below, not ${ twice }.`
    }
  }
}

export const SWINGS = {
  title: 'Swings',
  walletMove: {
    prompt: ({ name, share, change, isOwn }) => {
      return `${ name } is ${ share } of ${ walletWords(isOwn) } and is ${ change } today. If ` +
        'nothing else moved, how much did it move the whole wallet?'
    },
    why: ({ share, part, change, result }) => {
      return `${ share } of the wallet is ${ part } of it, so the wallet moves ${ part } × ` +
        `${ change } = ${ result }. A coin moves the wallet only as much as its share of it.`
    }
  },
  idea: ({ name, change }) => {
    return 'A swing is a day\'s move, and today\'s swing says nothing for sure about tomorrow\'s. ' +
      `${ name } swung ${ change } today.`
  },
  afterSwing: {
    prompt: ({ name, change }) => {
      return `You held $50 of ${ name } yesterday. After today's ${ change }, what is it worth?`
    },
    voice: ({ change }) => {
      return `You held $50 of me yesterday. I'm ${ movedWords(change) } today. What is it worth now?`
    },
    why: ({ change, worth }) => `$50 and ${ change } of it is ${ worth }.`
  },
  chartSwing: {
    prompt: ({ name, days }) => {
      return `The line is ${ name }'s price over its last ${ days } days. Tap the day it swung ` +
        'the most, up or down.'
    },
    voice: ({ days }) => {
      return `The line is my price over my last ${ days } days. Tap the day I swung the most, ` +
        'up or down.'
    },
    why: ({ name, date, change, next }) => {
      return `${ date }: ${ name } moved ${ change }, the steepest step on the chart, up or ` +
        `down.${ chartNextLine(next) } A big swing one day says nothing for sure about the next.`
    }
  },
  swungMore: {
    prompt: 'Which one swung more today? Read their faces.',
    why: ({ lines }) => listOf(lines)
  },
  biggerBag: {
    prompt: 'If each of these swings 10%, which one moves the wallet by the most dollars?',
    note: ({ value }) => `${ value } bag`,
    why: ({ lines }) => `${ listOf(lines) } The same 10% is more dollars on the bigger bag.`,
    line: ({ name, value, tenth }) => `${ name }: 10% of ${ value } is ${ tenth }`
  },
  guessDollars: {
    prompt: ({ name, value, change, isOwn, about = false }) => {
      const yours = isOwn ? `Your ${ name } is` : `Say you hold ${ name }, and it is`

      return `${ yours } worth ${ aboutWord(about) }${ value } after today's ${ change }. How ` +
        'many dollars did it move today?'
    },
    why: ({ before, value, moved }) => `It was ${ before } yesterday and is ${ value } now: ${ moved }.`
  },
  sameSwing: {
    prompt: ({ name, change }) => {
      return `${ name } moved ${ change } today. On a $1,000 bag that is more dollars than on a ` +
        '$100 bag.'
    },
    opposite: ({ name, change }) => {
      return `${ name } moved ${ change } today. On a $1,000 bag that is the same dollars as on a ` +
        '$100 bag.'
    },
    why: ({ change, small, big }) => `${ change } is ${ small } on $100 and ${ big } on $1,000.`
  },
  tomorrow: {
    prompt: ({ name, change }) => `${ name } swung ${ change } today. What does that say about tomorrow?`,
    options: {
      nothing: 'Nothing for sure',
      again: 'It will swing the same way again',
      back: 'It will swing back'
    },
    why: ({ name, change }) => {
      return `${ name }'s ${ change } says how far it moved today, not where it goes next.`
    }
  }
}

export const CHASING = {
  title: 'Chasing',
  bigRise: {
    prompt: 'A coin is up 60% today and everyone is talking about it. What does buying it now ' +
      'cost you?',
    options: {
      fewer: 'Fewer coins for your dollars, and it can fall back just as fast',
      nothing: 'Nothing: a coin this strong keeps on rising for now',
      less: 'Less risk, since everyone can see it is working'
    },
    why: () => {
      return 'After a big rise the same dollars buy fewer coins. A rise says nothing sure about ' +
        'tomorrow: it can keep going or fall back.'
    }
  },
  planNoChase: {
    prompt: 'A meal plan buys on its days, even after a big rise. What does that do?',
    options: {
      both: 'Fewer coins after a rise, more after a fall, with no guessing',
      dips: 'It skips the rises and only buys the dips, so it buys cheaper',
      beats: 'It always ends up cheaper than picking your own days'
    },
    why: () => {
      return 'A plan spends the same dollars each time: fewer coins after a rise, more after a ' +
        'fall. It does not chase and it does not wait, and it does not stop a coin from falling.'
    }
  },
  idea: ({ name, change, fewer }) => {
    return 'After a rise the same dollars buy fewer coins, and nobody knows if it rises again ' +
      `tomorrow. ${ name } is ${ change } today, so $10 buys ${ fewer } fewer coins.`
  },
  fewerCoins: {
    prompt: ({ name, change }) => {
      return `${ name } is ${ change } today. How many fewer coins does $10 buy than yesterday?`
    },
    voice: ({ change }) => {
      return `I'm ${ movedWords(change) } today. How many fewer of my coins does $10 buy than ` +
        'yesterday?'
    },
    why: ({ before, now, ratio, fewer }) => {
      return `It went from about ${ before } to ${ now }. ${ before } ÷ ${ now } = ${ ratio }, so ` +
        `$10 buys ${ ratio } times yesterday's coins: ${ fewer } fewer.`
    }
  },
  doubled: {
    prompt: ({ name, usd, price, double }) => {
      return `${ name } costs about ${ price }. If it doubles to ${ double }, how many coins ` +
        `does ${ usd } buy?`
    },
    why: ({ usd, double, coins, coinsBefore }) => {
      return `${ usd } ÷ ${ double } = ${ coins }, half the ${ coinsBefore } it buys now.`
    }
  },
  whyFull: {
    prompt: ({ name, change }) => `${ name } is ${ change } today. What does that do to a meal of it?`,
    options: {
      fewer: 'Each meal buys fewer coins than yesterday',
      more: 'Each meal buys more coins than yesterday',
      same: 'Each meal buys the same coins as before'
    },
    why: ({ name, change, fewer }) => {
      return `After ${ change }, $10 buys ${ fewer } fewer ${ name } than yesterday. It can still ` +
        'rise further.'
    }
  },
  pastFewerCoins: {
    prompt: ({ name, date, before, now }) => {
      return `On ${ date }, its best day of the last 30, ${ name } rose from about ${ before } to ` +
        `${ now }. How many fewer coins did $10 buy after the rise?`
    },
    why: ({ before, now, ratio, fewer }) => {
      return `${ before } ÷ ${ now } = ${ ratio }, so $10 bought ${ ratio } times the coins it ` +
        `did before the rise: ${ fewer } fewer.`
    }
  },
  pastTomorrow: {
    prompt: ({ name, date, change }) => {
      return `On ${ date } ${ name } rose ${ change } in a day, so it was sure to rise the next ` +
        'day too.'
    },
    opposite: ({ name, date, change }) => {
      return `After ${ name }'s ${ change } on ${ date }, nobody could know if it would rise the ` +
        'next day.'
    },
    why: ({ name, change, next, nextDate }) => {
      const after = next === null
        ? `${ name } could rise again, stall or fall.`
        : `The next day, ${ nextDate }, ${ name } moved ${ next }.`

      return `A ${ change } day says nothing for sure about the day after. ${ after }`
    }
  },
  tomorrow: {
    prompt: ({ name, change }) => `${ name } rose ${ change } today, so it will rise tomorrow too.`,
    opposite: ({ name, change }) => {
      return `Nobody knows if ${ name } rises tomorrow, even after today's ${ change }.`
    },
    why: ({ name, change }) => {
      return `${ change } today says nothing for sure about tomorrow. ${ name } can rise again, ` +
        'stall or fall.'
    }
  },
  fewestCoins: {
    prompt: 'Which one does $10 buy the fewest coins of, next to yesterday? Read their faces.',
    why: ({ lines }) => `${ listOf(lines) } The bigger the rise, the fewer coins $10 buys.`
  },
  coinsNow: {
    prompt: ({ name, usd, before, now, coinsBefore }) => {
      return `${ name } was ${ before } yesterday and is about ${ now } today. ${ usd } bought ` +
        `${ coinsBefore } coins yesterday. How many does it buy today?`
    },
    why: ({ usd, now, coinsNow }) => `${ usd } ÷ ${ now } = ${ coinsNow } coins.`
  }
}

// Unit 6: Costs and traps

// "Your POND", or for an example pet, which is never the player's: "A sample bag of POND".
const bagOf = ({ name, isOwn }) => (isOwn ? `Your ${ name }` : `A sample bag of ${ name }`)

export const SLIPPAGE = {
  title: 'Slippage',
  splitSale: {
    prompt: 'Your bag is 20% of its pools. What does selling it in smaller parts over a few days ' +
      'change?',
    options: {
      both: 'Each part slips less, but the price may move meanwhile',
      nothing: 'Nothing: the whole bag slips by the same amount either way',
      fee: 'It skips the swap fee, since small sales pay none'
    },
    why: () => {
      return 'A smaller sale is a smaller share of the pools, so it moves the price less. ' +
        'Waiting means the price can rise or fall before the last part sells, and each part ' +
        'still pays the fee.'
    }
  },
  idea: ({ name, bag, fetches, isOwn, stuck = null }) => {
    const idea = 'A sale moves the price against you, more so the bigger it is next to the ' +
      `pools. ${ bagOf({ name, isOwn }) } is ${ bag } of its pools, so one sale fetches about ` +
      `${ fetches } of its listed value.`

    return stuck ? `${ idea } ${ penStuckLine(stuck) }` : idea
  },
  fetchListed: {
    prompt: ({ name, bag, isOwn }) => {
      return `${ bagOf({ name, isOwn }) } is ${ bag } of its pools. Sold in one go, it would ` +
        'fetch its full listed value.'
    },
    opposite: ({ name, bag, isOwn }) => {
      return `${ bagOf({ name, isOwn }) } is ${ bag } of its pools. Sold in one go, it would ` +
        'fetch less than its listed value.'
    },
    why: ({ bag, fetches }) => {
      return `Every sale moves the price a little. One that is ${ bag } of the pools fetches about ` +
        `${ fetches } of its listed value.`
    }
  },
  fetchGuess: {
    prompt: ({ name, listed, bag, isOwn }) => {
      return `${ bagOf({ name, isOwn }) } is listed at ${ listed } and is ${ bag } of its pools. ` +
        'Sold in one go, about how much would it fetch?'
    },
    why: ({ fetch, fetches, bag }) => {
      return `About ${ fetch }: in a simple pool, a sale that is ${ bag } of the pools fetches ` +
        `about ${ fetches } of its listed value. Real pools differ.`
    }
  },
  biggerSale: {
    prompt: 'Each of these bags is sold in one go. Which one loses the biggest share of its ' +
      'listed value?',
    note: ({ bag }) => `bag is ${ bag } of its pools`,
    why: ({ lines }) => `${ listOf(lines) } The bigger the bag next to its pools, the more it slips.`,
    line: ({ name, bag }) => `${ name }: ${ bag } of its pools`
  },
  shareOfPools: {
    prompt: ({ name, usd, listed, isOwn }) => {
      const bag = isOwn ? 'your bag' : 'a sample bag of it'
      const which = isOwn ? 'your bag' : 'that bag'

      return `${ name }'s pools hold ${ usd }, and ${ bag } is listed at ${ listed }. What share ` +
        `of the pools is ${ which }?`
    },
    why: ({ listed, usd, bag }) => `${ listed } out of ${ usd } is ${ bag }.`
  },
  slipShare: {
    prompt: ({ name, usd, sale, share }) => {
      return `${ name }'s pools hold ${ usd }. You sell ${ sale }, which is ${ share } of that. ` +
        'About how much less than its listed value does the sale fetch?'
    },
    why: ({ share, less }) => {
      return `In a simple pool a sale that is ${ share } of the pools fetches about ${ less } less ` +
        'than its listed value.'
    }
  },
  sameSale: {
    prompt: ({ name, usd, big, small }) => {
      return `${ name } has ${ usd } in its pools. A ${ big } sale moves its price more than a ` +
        `${ small } sale.`
    },
    opposite: ({ name, usd, big, small }) => {
      return `${ name } has ${ usd } in its pools. A ${ big } sale moves its price less than a ` +
        `${ small } sale.`
    },
    why: ({ big, small, usd }) => {
      return `${ big } is a bigger share of ${ usd } than ${ small }, so it moves the price more.`
    }
  },
  closest: {
    prompt: 'Each of these gets the same $1,000 sale. Which one fetches closest to its listed value?',
    note: ({ usd }) => `${ usd } in its pools`,
    why: ({ lines }) => `${ listOf(lines) } The more money in the pools, the less a sale slips.`,
    line: ({ name, usd }) => `${ name }: ${ usd } in its pools`
  }
}

export const FEES = {
  title: 'Fees',
  tradeOften: {
    prompt: 'You swap in and out of a coin every day to catch its moves. What do the fees do?',
    options: {
      every: 'Take a share of every swap, win or lose',
      losses: 'Only cost you on the days the price goes against you',
      less: 'Get smaller the more you trade, like a bulk discount'
    },
    why: () => {
      return 'A fee is a share of every swap, whatever the price did. Swapping every day adds ' +
        'them up, so your calls have to beat the fees just to break even.'
    }
  },
  idea: ({ name, value, fees }) => {
    return 'Every swap pays the pool a fee, so going in and out pays it twice. ' +
      `${ name }: ${ value } in and out at a 0.3% fee costs ${ fees }.`
  },
  roundTrip: {
    prompt: ({ name, value, rate }) => {
      return `You buy ${ value } of ${ name } and later sell ${ value } of it, with a ${ rate } fee ` +
        'on each swap. What do the two fees cost?'
    },
    why: ({ value, rate, fee, fees }) => {
      return `${ rate } of ${ value } is ${ fee }, paid twice: ${ fees }.`
    }
  },
  tenTrips: {
    prompt: ({ name, trips, rate }) => {
      return `You trade ${ name } in and out ${ trips } times, with a ${ rate } fee on every swap. ` +
        'About what share of your money do the fees take?'
    },
    why: ({ swaps, rate, share }) => {
      return `${ swaps } swaps, each keeping all but ${ rate } of your money, take about ${ share } ` +
        'in all.'
    }
  },
  freeTrade: {
    prompt: ({ name, rate }) => {
      return `Selling ${ name } and buying it back the same day costs nothing if the price did not ` +
        `move, even with a ${ rate } fee.`
    },
    opposite: ({ name, rate }) => {
      return `Selling ${ name } and buying it back costs two ${ rate } fees, even if the price did ` +
        'not move.'
    },
    why: ({ rate }) => `Each swap pays the ${ rate } fee, whatever the price did.`
  },
  mostFees: {
    prompt: ({ rate }) => `With a ${ rate } fee on every swap, which costs the most in fees?`,
    option: ({ trades, usd }) => `${ trades } × ${ usd }`,
    why: ({ lines }) => `${ listOf(lines) } The fee is a share of all the money traded.`,
    line: ({ trades, usd, fees }) => `${ trades } × ${ usd } pays ${ fees }`
  },
  feeDollars: {
    prompt: ({ name, value, rate }) => {
      return `You swap ${ value } of ${ name } with a ${ rate } fee. How many dollars does the ` +
        'pool keep?'
    },
    why: ({ value, rate, fee }) => `${ rate } of ${ value } is ${ fee }.`
  },
  shareNotDollars: {
    prompt: ({ rate }) => `A pool takes a ${ rate } fee. What does it cost on a $10 swap and a $1,000 swap?`,
    options: ({ rate, small, big }) => ({
      share: `${ rate } of each: ${ small } and ${ big }`,
      same: `The same on both: ${ big } and ${ big }`,
      more: `More on the $10 swap: ${ big } and ${ small }`
    }),
    why: ({ rate, small, big }) => {
      return `A fee is a share of the swap: ${ rate } of $10 is ${ small }, of $1,000 ${ big }.`
    }
  }
}

export const NEW_COINS = {
  title: 'New coins',
  idea: ({ name, usd, share, mint, copycat = null }) => {
    const idea = 'A new coin has no price history, so its pools, holders and keys say more than ' +
      `its price. ${ name }: ${ usd } in its pools, top 10 wallets hold ${ share }, mint key ` +
      `${ keyWords(mint) }.`

    return copycat ? `${ idea } ${ penCopycatLine(copycat) }` : idea
  },
  warningSign: {
    prompt: 'Which of these is a warning sign on a new coin?',
    options: {
      mint: 'Its mint key is still set',
      up: 'Its price went up today',
      cheap: 'One coin costs under $0.01'
    },
    why: () => {
      return 'A set mint key means someone can still make more coins and water yours down. A ' +
        'rise or a low price says nothing about that.'
    }
  },
  whatTells: {
    prompt: 'A coin launched today has no price history. What tells you most about it?',
    options: {
      checks: 'Its pools, holders and keys',
      price: 'How much its price rose today',
      name: 'Its name and logo'
    },
    why: () => 'Pools, holders and keys are there from the first day. A price needs days to mean much.'
  },
  newest: {
    prompt: 'Which one joined your wallet most recently? Look at them.',
    why: ({ lines }) => `${ listOf(lines) } An egg was bought less than 1 day ago.`,
    line: ({ name, isEgg }) => `${ name }: ${ isEgg ? 'still an egg' : 'hatched' }`
  },
  noChart: {
    prompt: 'A coin launched today has a 90 day price chart to look back on.',
    opposite: 'A coin launched today has no 90 day price chart to look back on yet.',
    why: () => 'A chart only starts when the coin does. A day old coin has 1 day of prices at most.'
  },
  guessTop: {
    prompt: ({ name, cap, top }) => {
      return `${ name } is worth ${ cap }. Its top 10 wallets hold ${ top } of it. What share do ` +
        'they hold?'
    },
    why: ({ cap, top, share }) => {
      return `${ top } out of ${ cap } is about ${ share }. On a new coin this says more than the ` +
        'price does.'
    }
  },
  priceSaysLittle: {
    prompt: ({ name, change }) => {
      return `${ name } rose ${ change } today. That rise alone shows its pools, holders and keys ` +
        'are fine.'
    },
    opposite: ({ name, change }) => {
      return `${ name } rose ${ change } today. That rise alone says nothing about its pools, ` +
        'holders and keys.'
    },
    why: ({ name, usd, share }) => {
      return `A price can rise on any coin. ${ name }'s checks are their own numbers: ${ usd } in ` +
        `its pools, ${ share } in the top 10 wallets.`
    }
  },
  sameTicker: {
    prompt: ({ name, one, other }) => {
      return `Two coins in your wallet are both called ${ name }. One has ${ one } in its pools, ` +
        `the other ${ other }. What makes each one the coin it is?`
    },
    copyPrompt: ({ name, one, other, isOwn }) => {
      const yours = isOwn ? `Your ${ name } has` : `Say you hold ${ name }, with`

      return `${ yours } ${ one } in its pools. A new coin also called ${ name } shows up with ` +
        `${ other } in its pools. What tells you which one you hold?`
    },
    options: {
      address: 'Its address, and the pools that trade it',
      ticker: 'The ticker and the logo it shows',
      price: 'Which one costs more right now'
    },
    why: ({ name, one, other }) => {
      return `Anyone can launch a coin called ${ name }: the ticker is only a name. The address is ` +
        `the coin, and its pools are where its money is: ${ one } against ${ other }.`
    }
  },
  mintMeans: {
    prompt: ({ name, isSet }) => {
      return `${ name }'s mint key is ${ keyWords(isSet) }. What does that mean for its coins?`
    },
    options: {
      more: 'Someone can still make more and water yours down',
      none: 'Nobody can make more, so yours can\'t be watered down',
      price: 'Its price will rise, since more coins means more buzz'
    },
    why: ({ name, isSet }) => {
      return `${ name }'s mint key is ${ keyWords(isSet) }. A set mint key lets someone make more ` +
        'coins, and nothing about it says where the price goes.'
    }
  }
}

// Unit 7: The long game

// "SOL, JUP and GRIFT", or "SOL" alone.
const namesOf = (names) => {
  if (names.length <= 1) return names.join('')

  return `${ names.slice(0, -1).join(', ') } and ${ names.at(-1) }`
}

// "Today 4 of your 7 coins that moved fell", or on the example pets "On a sample day 8 of 13
// coins that moved rose".
const crowdWords = ({ went, moved, way, isOwn }) => {
  return isOwn
    ? `Today ${ went } of your ${ moved } coins that moved ${ way }`
    : `On a sample day ${ went } of ${ moved } coins that moved ${ way }`
}

// "SOL, JUP and GRIFT fell", "BONK rose": the coins of a list that went one way.
const wentWords = ({ names, way }) => `${ namesOf(names) } ${ way }`

export const TOGETHER = {
  title: 'Together',
  idea: ({ name, change, ...crowd }) => {
    return 'Coins often rise and fall on the same day, so coins that move together are not ' +
      `separate bets. ${ crowdWords(crowd) }, ${ name } among them: ${ change }.`
  },
  otherWay: {
    prompt: ({ crowd, shown, way }) => {
      return `${ crowd } of these ${ shown } coins of yours ${ way } today. Which one went the ` +
        'other way? Read their faces.'
    },
    why: ({ lines, name, odd }) => `${ listOf(lines) } Only ${ name } ${ odd }.`,
    line: ({ name, change }) => `${ name }: ${ change }`
  },
  howManyFell: {
    prompt: ({ list }) => `Your coins today: ${ list }. How many of them fell?`,
    why: ({ fell, shown }) => {
      if (fell.length === 0) return `None of the ${ shown } fell: they all rose.`

      return `${ wentWords({ names: fell, way: 'fell' }) }: ${ fell.length } of the ${ shown }.`
    }
  },
  sameDayBets: {
    prompt: 'Say you hold 5 coins that often rise and fall on the same day. How many separate ' +
      'bets is that, really?',
    options: {
      fewer: 'Fewer than 5, since on a bad day they often fall together',
      five: 'Exactly 5, since each coin is a bet of its own, whatever the day',
      more: 'More than 5, since each coin also spreads the risk of the others'
    },
    why: () => 'Coins that often fall together win and lose together, so 5 of them act like ' +
      'fewer bets.'
  },
  tradeOff: {
    prompt: 'What is the trade-off of holding many coins that often move alike?',
    options: {
      both: 'More to look after, and one bad day can still hit them all',
      safe: 'Less risk with every coin you add, however alike they move',
      one: 'Fewer bad days, since a fall only reaches one coin at a time'
    },
    why: () => 'Coins that move alike often fall together, so more of them spreads less risk than ' +
      'it looks.'
  },
  allFall: {
    prompt: ({ fall }) => {
      return `Say you hold 5 coins, $100 of each, and all 5 fall ${ fall } on the same day. What ` +
        'is the $500 worth then?'
    },
    why: ({ fall, left, one }) => {
      return `$500 down ${ fall } is ${ left }. Had only one of them fallen, it would be ${ one }.`
    }
  },
  mixedDay: {
    prompt: ({ fall, rise }) => {
      return `Say you hold 4 coins, $50 of each. On one day 3 of them fall ${ fall } and the ` +
        `other rises ${ rise }. What is the $200 worth then?`
    },
    why: ({ fall, rise, fallen, risen, left }) => {
      return `$150 down ${ fall } is ${ fallen }, and $50 up ${ rise } is ${ risen }: ${ left } ` +
        'in all. One coin going the other way softens a bad day, it does not undo it.'
    }
  },
  oftenNotAlways: {
    prompt: 'Coins that often fall on the same day can still go different ways on some days.',
    opposite: 'Coins that often fall on the same day fall together on every bad day.',
    why: () => 'Often is not every time: on some days one coin goes the other way.'
  }
}

// "3.8% under $1", or "2% over $1".
const offPegWords = ({ gap, isUnder }) => `${ gap } ${ isUnder ? 'under' : 'over' } $1`

export const STABLECOINS = {
  title: 'Stablecoins',
  idea: ({ name, price, gap, isUnder, isOff, isOn }) => {
    const start = 'A stablecoin is meant to stay at $1, so it is for standing still, not for ' +
      'growing.'

    if (isOff) {
      return `${ start } ${ name } is at ${ price } today, ${ offPegWords({ gap, isUnder }) }: a ` +
        'slip like that is a warning sign.'
    }

    const close = isOn ? 'right on $1' : 'within 1% of $1'

    return `${ start } ${ name } is at ${ price } today, ${ close }.`
  },
  whatFor: {
    prompt: 'What is a stablecoin for?',
    options: {
      still: 'Holding money still, since it is meant to stay at $1',
      grow: 'Growing money, since a coin at $1 has lots of room to rise',
      spread: 'Spreading risk, since it moves the other way to your coins'
    },
    why: () => 'A stablecoin aims to stay at $1. Staying still is the point, so it is not for ' +
      'growing.'
  },
  stockToken: {
    prompt: 'A tokenized stock is a token made to follow the price of a company\'s share. ' +
      'What does that say about its price?',
    options: {
      drifts: 'It aims for the share\'s price, but trades can move it off',
      same: 'It is the share itself, so the two prices can never differ',
      dollar: 'It stays at $1, since every token that follows a price does'
    },
    why: () => {
      return 'A tokenized stock aims for a share\'s price the way a stablecoin aims for $1. ' +
        'It trades in its own pools, so it can drift, and it rises and falls with the share.'
    }
  },
  pegMeans: {
    prompt: 'A stablecoin is meant to stay at $1. What does that say about its price?',
    options: {
      aims: 'It aims for $1, but trades can still take it off $1',
      never: 'It is held at $1 by a rule, so no trade can move it',
      empty: 'It can leave $1 only on days its pools are empty'
    },
    why: () => '"Meant to" is an aim, not a promise: a stablecoin can slip off $1.'
  },
  slipSign: {
    prompt: ({ name, price, isOwn }) => {
      const coin = isOwn ? name : `Say you hold ${ name ?? 'a stablecoin' }. It`

      return `${ coin } is meant to stay at $1 and is at ${ price }. What does that slip tell you?`
    },
    options: {
      warning: 'Trouble, maybe: a slip is a warning sign',
      safe: 'Nothing much: a stablecoin is safe at any price',
      bargain: 'Good news: it is sure to climb back to $1 soon'
    },
    why: ({ name, price, gap, isUnder }) => {
      return `${ name ?? 'It' } is at ${ price }, ${ offPegWords({ gap, isUnder }) }. A slip can ` +
        'be the start of trouble.'
    }
  },
  worthAt: {
    prompt: ({ name, price }) => {
      const coins = name ?? 'coins of a stablecoin'

      return `Say you hold 100 ${ coins }, each meant to be worth $1. At ${ price } a coin, what ` +
        'are they worth?'
    },
    why: ({ price, worth }) => {
      return `100 × ${ price } = ${ worth }. A stablecoin is worth its price, not the $1 it aims for.`
    }
  },
  slipShare: {
    prompt: ({ name, price, isUnder, isOwn }) => {
      const side = isUnder ? 'under' : 'over'
      const coin = isOwn ? name : `Say you hold ${ name ?? 'a stablecoin' }. It`

      return `${ coin } is meant to stay at $1 and is at ${ price }. How far ${ side } $1 is that?`
    },
    why: ({ price, diff, gap, isUnder }) => {
      const sum = isUnder ? `$1 - ${ price }` : `${ price } - $1`

      return `${ sum } = ${ diff }, which is ${ gap } of $1.`
    }
  },
  othersStillMove: {
    prompt: 'A stablecoin in your wallet does not stop your other coins from falling.',
    opposite: 'A stablecoin in your wallet keeps your other coins from falling as far.',
    why: () => 'It only holds its own money still. Your other coins rise and fall just as before.'
  },
  whichSlipped: {
    prompt: ({ isOwn }) => {
      const coins = isOwn ? 'your stablecoins' : 'these sample stablecoins'

      return `Which of ${ coins } is furthest from the $1 it is meant to stay at?`
    },
    why: ({ lines, name }) => `${ listOf(lines) } ${ name } is furthest from $1.`,
    line: ({ name, price }) => `${ name }: ${ price }`
  }
}

export const TIME = {
  title: 'Time',
  idea: ({ name, change, after, added }) => {
    return 'Ups and downs multiply, they do not add: +10% three times on $100 is $133.10, not ' +
      `$130. Three days like ${ name } today, ${ change } each, would turn $100 into ${ after }, ` +
      `not ${ added }.`
  },
  threeUps: {
    prompt: ({ rate }) => {
      return `Say a coin rises ${ rate } three days in a row. About what does $100 in it become?`
    },
    why: ({ steps, about }) => {
      return `$100 rises to ${ steps[0] }, then ${ steps[1] }, then ${ steps[2] }, about ${ about }: ` +
        'each rise starts from the last.'
    }
  },
  threeDowns: {
    prompt: ({ rate }) => {
      return `Say a coin falls ${ rate } three days in a row. What is $100 in it worth then?`
    },
    why: ({ steps }) => {
      return `$100 falls to ${ steps[0] }, then ${ steps[1] }, then ${ steps[2] }: each fall takes a ` +
        'share of less.'
    }
  },
  liveThree: {
    prompt: ({ name, change, isOwn }) => {
      const coin = isOwn ? name : `${ name }, a sample coin,`

      return `${ coin } is ${ change } today. Say it did that three days in a row: what would $100 ` +
        'in it become?'
    },
    voice: ({ change, isOwn }) => {
      const sample = isOwn ? '' : 'a sample coin, '

      return `I'm ${ sample }${ movedWords(change) } today. Say I did that three days in a row: ` +
        'what would $100 in me become?'
    },
    why: ({ steps, way }) => {
      return `$100 ${ way } to ${ steps[0] }, then ${ steps[1] }, then ${ steps[2] }: each move starts ` +
        'from the last.'
    }
  },
  upDown: {
    prompt: ({ rise, fall }) => {
      return `Say a coin rises ${ rise } one day and falls ${ fall } the next. It is back where it ` +
        'started.'
    },
    why: ({ rise, fall, high, end }) => {
      return `$100 up ${ rise } is ${ high }, and ${ high } down ${ fall } is ${ end }.`
    }
  },
  multiply: {
    prompt: 'Each up or down is a share of what is there after the one before it.',
    opposite: 'Each up or down is a share of the $100 you started with, so they add up.',
    why: () => '+10% three times on $100 is $133.10, not $130: each rise is a share of the last.'
  },
  needNextMonth: {
    prompt: 'A coin can fall 50% in a month. You need some money next month. Which thought ' +
      'fits?',
    options: {
      no: 'It could be worth half on the day you need it',
      yes: 'A month is long enough for it to come back',
      rare: 'A fall that big is rare, so the risk is small'
    },
    why: () => 'Money you need soon has no time to wait out a fall. Half of it could be gone.'
  },
  whyNotAdd: {
    prompt: 'Why is +10% three times on $100 $133.10, and not $130?',
    options: {
      base: 'Each rise is a share of the bigger amount before it',
      fees: 'Each rise also pays back a little of the swap fees',
      late: 'The third rise of a run counts more than the first two'
    },
    why: () => '+10% of $110 is $11, and +10% of $121 is $12.10: each rise starts higher.'
  },
  timeTradeOff: {
    prompt: 'Say you hold a coin that swings a lot, for many months. What does the time add?',
    options: {
      both: 'More ups and downs, and they multiply both ways',
      safe: 'Safety, since a longer hold makes a rise more sure',
      cancel: 'Nothing, since the ups and downs cancel out in time'
    },
    why: () => 'Over more days come more moves, each a share of what is left, up or down.'
  }
}

// Shared by the pick questions that list one number per pet.
export const changeLine = ({ name, change }) => `${ name }: ${ change }`

// The same, with the face the pet wears, for picks graded on faces: "FALL is bawling: -55%".
export const faceChangeLine = ({ name, face, change }) => `${ name } is ${ face }: ${ change }`
