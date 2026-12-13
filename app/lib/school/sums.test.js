import { describe, expect, it } from 'vitest'
import { demoCardsOn } from '@/app/lib/demo'
import { LESSONS, LESSON_KEYS, SUM_KINDS, lessonOf } from '@/app/lib/school/lessons'
import { rngOf } from '@/app/lib/school/numbers'
import { fetchShareOf } from '@/app/lib/school/slippage'

// Every sum the school prints, checked the way a player would check it: read the numbers off the
// printed prompt, clue and options, redo the arithmetic on them, and compare with the printed
// answer and why. Nothing here reads a pet's own fields, so a maker that works from an unrounded
// number is caught even when its own sums agree with themselves.

// A printed number: "$1.2K", "-14%", "1,900", "$0.00002171", "81.8T", "<0.1%".
const NUMBER = String.raw`<?[-+]?\$?\d(?:[\d,]*\d)?(?:\.\d+)?[KMBT]?%?`

const SCALES = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 }

// The number and the size of its last printed digit: "$1.2K" is 1200, to the nearest 100. A
// "<0.1%" is only a bound.
const readOf = (text) => {
  const [, bound, sign, digits, decimals = '', suffix = ''] = text
    .match(/^(<?)([-+]?)\$?(\d(?:[\d,]*\d)?)(?:\.(\d+))?([KMBT]?)/)

  const scale = SCALES[suffix] ?? 1
  const value = Number(`${ digits.replaceAll(',', '') }.${ decimals || '0' }`) * scale

  return {
    text,
    value: sign === '-' ? -value : value,
    unit: 10 ** -decimals.length * scale,
    isBound: bound === '<'
  }
}

// A pattern with # for each number: "costs #\. If it doubles to #".
const patternOf = (source, flags = '') => {
  return new RegExp(source.replaceAll('#', `(${ NUMBER })`), flags)
}

const grab = (text, source) => {
  const match = String(text ?? '').match(patternOf(source))
  if (!match) throw new Error(`"${ text }" does not read as /${ source }/`)

  return match.slice(1).filter((part) => part !== undefined).map(readOf)
}

const grabAll = (text, source) => {
  return [...String(text ?? '').matchAll(patternOf(source, 'g'))].map((match) => {
    return match.slice(1).map(readOf)
  })
}

// A printed result is right when the sum on the printed inputs rounds to it: within half its
// last digit, and a sum right on the half rounded up, as a person rounds.
const isPrinted = (computed, read) => {
  if (read.isBound) return Math.abs(computed) < read.value

  const tiny = read.unit * 1e-6
  const over = Math.abs(read.value) - Math.abs(computed)
  const isOnHalf = Math.abs(Math.abs(over) - read.unit / 2) <= tiny

  return isOnHalf ? over > 0 : Math.abs(over) < read.unit / 2
}

const rightTextOf = (question) => {
  return readOf(question.options.find((option) => option.key === question.answer).text)
}

// A slider answer must be the sum itself, or it rounded to the slider's step. A sum asked as a
// choice has the sum as its right option, as printed.
const isAnswer = (question, computed) => {
  if (question.type === 'choice') return isPrinted(computed, rightTextOf(question))

  const slack = question.range.step / 2 + 1e-9 * Math.max(1, Math.abs(computed))

  return Math.abs(question.answer - computed) <= slack
}

// Each row: what a printed number should be, and the sum a player does to get it.
const row = (label, computed, read) => ({ label, computed, read })

// A step that adds or takes away printed numbers comes out exact, to the last digit they have,
// because the next step starts from it: "$1,385 - $346.25" prints $1,038.75, never $1,039.
const exactRow = (label, computed, read) => {
  const isExact = Math.abs(computed - read.value) <= 1e-9 * Math.max(1, Math.abs(computed))

  return { label: `${ label } ${ read.text }, exactly ${ computed }`, isRight: isExact }
}

const answerRow = (question, computed) => ({ label: 'answer', computed, answer: question })

// An "about" result from $10 up is the sum to 3 significant digits: "About $2,140" for 2,136.
const aboutRow = (label, computed, read) => {
  const about = Math.abs(computed) < 10 ? computed : Number(computed.toPrecision(3))

  return row(label, about, read)
}

// Two buys of the same dollars, the first at the coin's easy price: "BEAM is about $0.61. You
// buy $6.10 of it at that price and $6.10 more at $0.488."
const EASY_BUYS = 'is about #\\. You buy # of it at that price and # more at #'

// A ratio of two printed prices and what it does to the coins: "$0.042 ÷ $0.019 = 2.21, so the
// same dollars buy 2.21 times the coins: 121% more."
const RATIO_WHY = (buys, way) => `# ÷ # = #, so ${ buys } # times [^:]*: # ${ way }`

const decimalsOf = (read) => (read.text.match(/\.(\d+)/)?.[1].length ?? 0)

// A chain of parts and their total: every part and the total print with the same decimals, the
// total is exactly the sum of the printed parts, it rounds right from the sum done on the
// prompt's own numbers, and the right option is that total, as printed. "172 and 86.21, so
// 258.21" and "584 and 292, so 876" (876.68 from the prices) both fail here.
const chainRows = ({ parts, total, exact, question }) => {
  const texts = [...parts, total].map((read) => read.text).join(', ')
  const decimals = [...parts, total].map(decimalsOf)
  const right = rightTextOf(question)
  const isSameOption = right.value === total.value && decimalsOf(right) === decimalsOf(total)
  const added = parts.reduce((sum, part) => sum + part.value, 0)

  return [
    { label: `same decimals in ${ texts }`, isRight: new Set(decimals).size === 1 },
    exactRow('total', added, total),
    row('total from the prices', exact, total),
    { label: `right option ${ right.text } is the total ${ total.text }`, isRight: isSameOption }
  ]
}

const riseBackOf = (change) => (1 / (1 + change / 100) - 1) * 100

// The coins and average of buys, from the printed amounts and prices.
const buysRows = (buys, why) => {
  const [spent, got, , , average] = grab(why, '# bought # coins, and # ÷ # = #')
  const coins = buys.reduce((total, [usd, price]) => total + usd.value / price.value, 0)
  const usd = buys.reduce((total, [dollars]) => total + dollars.value, 0)

  return [
    row('spent', usd, spent),
    row('coins', coins, got),
    row('average', spent.value / got.value, average)
  ]
}

const pairsOf = (reads) => reads.reduce((pairs, read, index) => {
  return index % 2 === 0 ? [...pairs, [read, reads[index + 1]]] : pairs
}, [])

const trimRows = (question, by) => {
  const [value] = grab(question.prompt, '(?:worth|hold) (?:about )?#')
  const source = '# \\w+ to #,? plus the # you took out is #,? against #'
  const [kept, moved, quarter, total, untrimmed] = grab(question.why, source)

  return [
    row('quarter', value.value / 4, quarter),
    exactRow('kept', value.value - quarter.value, kept),
    row('moved', kept.value * by, moved),
    exactRow('total', moved.value + quarter.value, total),
    row('untrimmed', value.value * by, untrimmed),
    row('right option', total.value, rightTextOf(question))
  ]
}

const topShareRows = (question, source) => {
  const [cap, top] = grab(question.prompt, source)
  const [share] = grab(question.why, 'is about #')
  const computed = top.value / cap.value * 100

  return [row('share', computed, share), answerRow(question, computed)]
}

const sizeNoteRows = (question) => {
  const notes = question.options.map((option) => grab(option.note, '# a coin, # coins out'))
  const caps = grabAll(question.why, '[A-Z]+: #').map(([cap]) => cap)

  return notes.map(([price, out], index) => row('cap', price.value * out.value, caps[index]))
}

// Cents as a person writes them down after each step: $86.00, then $73.96.
const toCents = (value) => Math.round(Number((value * 100).toPrecision(12))) / 100

// $100 moved the same share three times, each step from the cents printed before it.
const threeStepsRows = (question, move) => {
  const steps = grab(question.why, '\\$100 \\w+ to #, then #, then #')
  const starts = [100, ...steps.slice(0, -1).map((step) => step.value)]

  const last = steps.at(-1).value
  const answer = question.type === 'guess'
    ? answerRow(question, last)
    : row('right option', last, rightTextOf(question))

  const stepRow = (step, index) => {
    return row(`step ${ index + 1 }`, starts[index] * (1 + move / 100), step)
  }

  return [...steps.map(stepRow), answer]
}

// A stablecoin's price and how far off $1 it is: "$1 - $0.95 = $0.05, which is 5% of $1".
const pegGapRows = (price, text) => {
  const [diff, gap] = grab(text, '= #, which is # of')

  return [
    exactRow('off $1', Math.abs(1 - price.value), diff),
    row('share of $1', diff.value * 100, gap)
  ]
}

const CHECKS = {
  'mood.guessMove': (question) => {
    const [before, now] = grab(question.clue, 'ago: #\\. Now: #\\.')
    const [change] = grab(question.why, 'is #:')
    const computed = (now.value / before.value - 1) * 100

    return [row('change', computed, change), answerRow(question, computed)]
  },
  'energy.moreMoney': (question) => {
    const notes = question.options.map((option) => grab(option.note, '# trades of about #'))
    const volumes = grabAll(question.why, ': # traded').map(([volume]) => volume)

    return notes.map(([trades, each], index) => {
      return row('each', volumes[index].value / trades.value, each)
    })
  },
  'energy.biggerTrades': (question) => {
    const notes = question.options.map((option) => grab(option.note, '# traded in # trades'))
    const eaches = grabAll(question.why, 'about # a trade').map(([each]) => each)

    return notes.map(([volume, trades], index) => {
      return row('each', volume.value / trades.value, eaches[index])
    })
  },
  'energy.perTrade': (question) => {
    const [volume, trades] = grab(question.prompt, 'had # traded in # trades')
    const [each] = grab(question.why, '= # a trade')

    return [
      row('why', volume.value / trades.value, each),
      row('right option', volume.value / trades.value, rightTextOf(question))
    ]
  },
  'energy.howMuch': (question) => {
    const [trades, each] = grab(question.prompt, 'had # trades of about #')
    const [total] = grab(question.why, ': # traded')

    return [
      row('why', trades.value * each.value, total),
      row('right option', trades.value * each.value, rightTextOf(question))
    ]
  },
  'size.bigger': sizeNoteRows,
  'size.smaller': sizeNoteRows,
  'size.cheapButBig': sizeNoteRows,
  'size.overBillion': (question) => {
    const [price, out] = grab(question.prompt, 'costs # a coin, with # coins out')
    const [cap] = grab(question.why, 'worth #\\.')

    return [row('cap', price.value * out.value, cap)]
  },
  'size.worthMore': (question) => {
    const source = 'costs # with # coins out, [A-Z]+ # with # out'
    const [price, out, otherPrice, otherOut] = grab(question.prompt, source)
    const [cap, otherCap] = grab(question.why, ': #, [A-Z]+: #\\.')

    return [
      row('cap', price.value * out.value, cap),
      row('other cap', otherPrice.value * otherOut.value, otherCap)
    ]
  },
  'size.million': (question) => {
    const [price] = grab(question.prompt, 'costs #\\.')
    const [total] = grab(question.why, '= #\\.')

    return [
      row('why', price.value * 1e6, total),
      row('right option', price.value * 1e6, rightTextOf(question))
    ]
  },
  'size.capTimes': (question) => {
    const [cap] = grab(question.prompt, 'worth (?:about )?#\\.')
    const by = { halves: 0.5, doubles: 2, triples: 3 }[question.prompt.match(/price (\w+)/)[1]]
    const [total] = grab(question.why, 'becomes #\\.')

    return [row('why', cap.value * by, total), answerRow(question, cap.value * by)]
  },
  'size.howBig': (question) => {
    const [price, out] = grab(question.prompt, 'costs # a coin, with # coins out')
    const [cap] = grab(question.why, 'market cap is #\\.')

    return [
      row('why', price.value * out.value, cap),
      row('right option', price.value * out.value, rightTextOf(question))
    ]
  },
  'average.twoBuys': (question) => {
    const [first, firstUsd, secondUsd, second] = grab(question.prompt, EASY_BUYS)

    const [middle] = grab(question.why, 'the prices, #\\.')
    const sums = buysRows([[firstUsd, first], [secondUsd, second]], question.why)

    return [
      ...sums,
      row('middle', (first.value + second.value) / 2, middle),
      row('right option', sums[2].read.value, rightTextOf(question))
    ]
  },
  'average.halfPrice': (question) => {
    const [first, firstUsd, secondUsd, second] = grab(question.prompt, EASY_BUYS)

    const sums = buysRows([[firstUsd, first], [secondUsd, second]], question.why)

    return [...sums, row('right option', sums[2].read.value, rightTextOf(question))]
  },
  'average.threeBuys': (question) => {
    const [usd, first, second, third] = grab(question.prompt, 'buy # of it three times, at #, #, #')
    const sums = buysRows([[usd, first], [usd, second], [usd, third]], question.why)
    const [spent, got] = grab(question.why, '# bought # coins')

    return [...sums, answerRow(question, spent.value / got.value)]
  },
  'average.lower': (question) => {
    const [firstUsd, first, secondUsd] = grab(
      question.prompt,
      'buy # of .* at about #, then # more'
    )

    const [second, average] = grab(question.why, 'second buy was at #: your average comes to #')
    const coins = firstUsd.value / first.value + secondUsd.value / second.value

    return [row('average', (firstUsd.value + secondUsd.value) / coins, average)]
  },
  'average.middle': (question) => {
    const [firstUsd, first, secondUsd, second] = grab(
      question.prompt,
      'buy # at about # and # at #'
    )

    const [middle] = grab(question.prompt, '(?:is|under) #, (?:right in|the middle)')
    const [spent, got, average] = grab(question.why, 'average is # ÷ # = #')
    const coins = firstUsd.value / first.value + secondUsd.value / second.value

    return [
      row('middle', (first.value + second.value) / 2, middle),
      row('spent', firstUsd.value + secondUsd.value, spent),
      row('coins', coins, got),
      row('average', spent.value / got.value, average)
    ]
  },
  'average.coinsGot': (question) => {
    const [first, firstUsd, secondUsd, second] = grab(
      question.prompt,
      'is about #\\. You spend # on it at that price and # when it costs #'
    )

    const [, , firstCoins, , , secondCoins, total] = grab(
      question.why,
      '# ÷ # = # and # ÷ # = #,? so #'
    )

    const exact = firstUsd.value / first.value + secondUsd.value / second.value

    return [
      row('first coins', firstUsd.value / first.value, firstCoins),
      row('second coins', secondUsd.value / second.value, secondCoins),
      ...chainRows({ parts: [firstCoins, secondCoins], total, exact, question })
    ]
  },
  'dips.moreCoins': (question) => {
    const [before, now] = grab(question.prompt, 'from about # to #\\.')
    const [, , ratio, times, more] = grab(question.why, RATIO_WHY('the same dollars buy', 'more'))
    const isWrong = (option) => option.key !== question.answer
    const wrongs = question.options.filter(isWrong).map((option) => grab(option.text, '#')[0])
    const fall = (1 - now.value / before.value) * 100

    // A wrong option is the fall from the printed prices, or half or twice the answer, and
    // never within 1.5 points of the answer.
    const mistakes = [fall, more.value / 2, more.value * 2]
    const isMistake = (read) => mistakes.some((value) => isPrinted(value, read))

    const wrongRows = wrongs.map((read) => ({
      label: `wrong option ${ read.text } is a mistake 1.5 points or more from ${ more.text }`,
      isRight: isMistake(read) && Math.abs(read.value - more.value) >= 1.5
    }))

    return [
      row('ratio', before.value / now.value, ratio),
      exactRow('times', ratio.value, times),
      exactRow('more', (ratio.value - 1) * 100, more),
      row('more from the prices', (before.value / now.value - 1) * 100, more),
      { label: 'right option', isRight: rightTextOf(question).text === more.text },
      ...wrongRows
    ]
  },
  'plans.bestWeek': (question) => {
    const prices = question.options.map((option) => grab(option.text, ': #')[0].value)
    const [usd, low, lowCoins, high, highCoins] = grab(
      question.why,
      '# at # buys # coins, at # only #'
    )

    return [
      row('low', Math.min(...prices), low),
      row('high', Math.max(...prices), high),
      row('low coins', usd.value / low.value, lowCoins),
      row('high coins', usd.value / high.value, highCoins)
    ]
  },
  'plans.planAverage': (question) => {
    const source = 'buys # of it four times, at #, #, #, #'
    const [usd, ...prices] = grab(question.prompt, source)
    const sums = buysRows(prices.map((price) => [usd, price]), question.why)

    return [...sums, row('right option', sums[2].read.value, rightTextOf(question))]
  },
  'plans.lowBuysMore': (question) => {
    const [usd, highCoins, high, lowCoins, low] = grab(
      question.why,
      '# buys # coins at # and # at #'
    )

    return [
      row('low price', high.value * 0.8, low),
      row('coins at the high price', usd.value / high.value, highCoins),
      row('coins at the low price', usd.value / low.value, lowCoins)
    ]
  },
  'plans.planCost': (question) => {
    const asked = 'buys # of .* every # days, from day # to day #'
    const [usd, every, , days] = grab(question.prompt, asked)
    const source = 'Day # to day # is # ÷ # = # buys, and # × # = #\\.'
    const [, , , , buys, , , spent] = grab(question.why, source)

    return [
      row('buys', days.value / every.value, buys),
      row('spent', buys.value * usd.value, spent),
      row('right option', buys.value * usd.value, rightTextOf(question))
    ]
  },
  'plans.belowMiddle': (question) => {
    const source = '# at # and # at # is # for # coins, so # a coin, under the plain average of #'
    const [firstUsd, first, secondUsd, second, spent, got, average, middle] = grab(
      question.why,
      source
    )

    const coins = firstUsd.value / first.value + secondUsd.value / second.value

    return [
      row('spent', firstUsd.value + secondUsd.value, spent),
      row('coins', coins, got),
      row('average', spent.value / got.value, average),
      row('middle', (first.value + second.value) / 2, middle)
    ]
  },
  'pools.saleShare': (question) => {
    const [pools, sale] = grab(question.prompt, 'hold #\\. Someone sells #\\.')
    const [share] = grab(question.why, 'is #\\.')
    const computed = sale.value / pools.value * 100

    return [row('share', computed, share), answerRow(question, computed)]
  },
  'holders.guessTop': (question) => {
    return topShareRows(question, 'worth #, and its top 10 wallets hold #')
  },
  'holders.restHold': (question) => {
    const [top] = grab(question.prompt, 'hold # of')
    const [rest] = grab(question.why, '= #\\.')

    return [
      exactRow('rest', 100 - top.value, rest),
      row('right option', 100 - top.value, rightTextOf(question))
    ]
  },
  'holders.restMore': (question) => {
    const [top] = grab(question.prompt, 'hold # of')
    const [rest] = grab(question.why, 'everyone else #')

    return [row('rest', 100 - top.value, rest)]
  },
  'keys.doubled': (question) => {
    const [price] = grab(question.prompt, 'costs #\\.')
    const [half] = grab(question.why, '÷ 2 = #\\.')

    return [
      row('why', price.value / 2, half),
      row('right option', price.value / 2, rightTextOf(question))
    ]
  },
  'trims.quarter': (question) => {
    const [value] = grab(question.prompt, '(?:worth|hold) (?:about )?#')
    const [, quarter, rest] = grab(question.why, '# ÷ 4 = #, and # stays')

    return [
      row('quarter', value.value / 4, quarter),
      exactRow('rest', value.value - quarter.value, rest),
      row('right option', value.value / 4, rightTextOf(question))
    ]
  },
  'trims.keep': (question) => {
    const [amount] = grab(question.prompt, 'hold # ')
    const [kept] = grab(question.why, '× 0.75 = #\\.')

    return [
      row('kept', amount.value * 0.75, kept),
      row('right option', amount.value * 0.75, rightTextOf(question))
    ]
  },
  'trims.doubles': (question) => {
    const [value] = grab(question.prompt, '(?:worth|hold) (?:about )?#')
    const [kept, doubled] = grab(question.why, 'kept #,? and doubled that is #')

    return [row('kept', value.value * 0.75, kept), row('doubled', kept.value * 2, doubled)]
  },
  'trims.halves': (question) => trimRows(question, 0.5),
  'trims.doublesCost': (question) => trimRows(question, 2),
  'trims.whatsLeft': (question) => {
    const [value] = grab(question.prompt, '(?:worth|hold) (?:about )?#')
    const [left] = grab(question.why, '× 0.8 = #\\.')

    return [row('left', value.value * 0.8, left), answerRow(question, left.value)]
  },
  'tooBig.guessShare': (question) => {
    const [value, total] = grab(
      question.prompt,
      'is # of (?:your|this sample) wallet, which is worth #'
    )

    const [share] = grab(question.why, ': #\\.')
    const computed = value.value / total.value * 100

    return [row('share', computed, share), answerRow(question, computed)]
  },
  'tooBig.overHalf': (question) => {
    const [value, total] = grab(
      question.prompt,
      'is # of (?:your|this sample) wallet, which is worth #'
    )

    const [share] = grab(question.why, ': #\\.')

    return [row('share', value.value / total.value * 100, share)]
  },
  'tooBig.falls': (question) => {
    const [share] = grab(question.prompt, 'is # of (?:your|this sample) wallet')
    const [, half] = grab(question.why, 'Half of # is #\\.')

    return [
      row('half', share.value / 2, half),
      row('right option', share.value / 2, rightTextOf(question))
    ]
  },
  'tooBig.doubles': (question) => {
    const [total, value] = grab(question.prompt, 'worth #, and [A-Z]+ is # of it')
    const [sum] = grab(question.why, '= #\\.')

    return [
      row('sum', total.value + value.value, sum),
      row('right option', total.value + value.value, rightTextOf(question))
    ]
  },
  'tooBig.smallest': (question) => {
    const [value, total] = grab(question.prompt, 'is # of a # wallet')
    const [share] = grab(question.why, 'is # of the wallet')

    return [row('share', value.value / total.value * 100, share)]
  },
  'comebacks.backUp': (question) => {
    const [change] = grab(question.prompt, 'is # today')
    const [before, now, , need] = grab(question.why, 'went from # to #\\. Back to # is #,')
    const computed = riseBackOf(change.value)

    return [
      row('before', now.value / (1 + change.value / 100), before),
      row('need', computed, need),
      answerRow(question, computed)
    ]
  },
  'comebacks.halfBack': (question) => {
    const [price, fall, after] = grab(question.prompt, 'costs #\\. If it fell # to #')
    const [need] = grab(question.why, 'is #\\.')

    return [
      row('after', price.value * (1 - fall.value / 100), after),
      row('need', riseBackOf(-fall.value), need),
      row('need from the prices', (price.value / after.value - 1) * 100, need),
      row('right option', riseBackOf(-fall.value), rightTextOf(question))
    ]
  },
  'comebacks.downUp': (question) => {
    const [price, fall, rise] = grab(question.prompt, 'costs #\\. It falls #, then rises #\\.')
    const [, , low, , , end] = grab(question.why, '# down # is #, and # up # is #\\.')
    const isBack = end.text === price.text

    return [
      row('low', price.value * (1 - fall.value / 100), low),
      row('end', low.value * (1 + rise.value / 100), end),
      { label: 'answer', isRight: question.answer === isBack }
    ]
  },
  'comebacks.shortBy': (question) => {
    const [price, fall, rise] = grab(question.prompt, 'costs #\\. It falls #, then rises #\\.')
    const [, low, , , end] = grab(question.why, 'Down # is #\\. Up # from # is #,')

    return [
      row('low', price.value * (1 - fall.value / 100), low),
      row('end', low.value * (1 + rise.value / 100), end),
      row('right option', end.value, rightTextOf(question))
    ]
  },
  'comebacks.twoDays': (question) => {
    const [change] = grab(question.prompt, 'is # today')
    const [left, below] = grab(question.why, ': # of yesterday\'s price, so # below')
    const kept = (1 + change.value / 100) ** 2 * 100

    return [
      row('left', kept, left),
      row('below', 100 - kept, below),
      answerRow(question, 100 - kept)
    ]
  },
  'comebacks.needsMost': (question) => {
    return grabAll(question.why, ': #, needs #').map(([change, need]) => {
      return row('need', riseBackOf(change.value), need)
    })
  },
  'swings.afterSwing': (question) => {
    const [change] = grab(question.prompt, 'After today\'s #,')
    const [, , worth] = grab(question.why, '# and # of it is #\\.')

    return [
      row('worth', 50 * (1 + change.value / 100), worth),
      row('right option', 50 * (1 + change.value / 100), rightTextOf(question))
    ]
  },
  'swings.biggerBag': (question) => {
    return grabAll(question.why, '# of # is #').map(([share, value, part]) => {
      return row('part', share.value / 100 * value.value, part)
    })
  },
  'swings.guessDollars': (question) => {
    const [value, change] = grab(question.prompt, 'worth (?:about )?# after today\'s #\\.')
    const [before, , moved] = grab(question.why, 'was # yesterday and is # now: #\\.')

    return [
      row('before', value.value / (1 + change.value / 100), before),
      row('moved', Math.abs(value.value - before.value), moved),
      answerRow(question, moved.value)
    ]
  },
  'swings.sameSwing': (question) => {
    const [change, small, big] = grab(question.why, '# is # on \\$100 and # on \\$1,000')

    return [
      row('on $100', Math.abs(change.value), small),
      row('on $1,000', Math.abs(change.value) * 10, big)
    ]
  },
  'chasing.fewerCoins': (question) => {
    const [change] = grab(question.prompt, 'is # today')
    const [before, now] = grab(question.why, 'from about # to #\\.')
    const [, , ratio, , times, fewer] = grab(question.why, RATIO_WHY('# buys', 'fewer'))
    const computed = (1 - ratio.value) * 100

    return [
      row('before', now.value / (1 + change.value / 100), before),
      row('ratio', before.value / now.value, ratio),
      exactRow('times', ratio.value, times),
      exactRow('fewer', computed, fewer),
      answerRow(question, computed)
    ]
  },
  'chasing.doubled': (question) => {
    const [price, double, usd] = grab(
      question.prompt,
      'costs about #\\. If it doubles to #, how many coins does #'
    )

    const [, , got, before] = grab(question.why, '# ÷ # = #,? half the #')

    return [
      row('double', price.value * 2, double),
      row('coins', usd.value / double.value, got),
      row('coins now', usd.value / price.value, before),
      row('right option', usd.value / double.value, rightTextOf(question))
    ]
  },
  'chasing.whyFull': (question) => {
    const [change] = grab(question.prompt, 'is # today')
    const [, , fewer] = grab(question.why, 'After #, # buys # fewer')

    return [row('fewer', (1 - 1 / (1 + change.value / 100)) * 100, fewer)]
  },
  'chasing.coinsNow': (question) => {
    const source = 'was # yesterday and is about # today\\. # bought # coins'
    const [before, now, usd, coinsBefore] = grab(question.prompt, source)
    const [, , got] = grab(question.why, '# ÷ # = # coins')

    return [
      row('coins before', usd.value / before.value, coinsBefore),
      row('coins now', usd.value / now.value, got),
      row('right option', usd.value / now.value, rightTextOf(question))
    ]
  },
  'slippage.fetchListed': (question) => {
    const [bag] = grab(question.prompt, 'is # of its pools')
    const [, fetches] = grab(question.why, 'is # of the pools fetches about #')

    return [row('fetches', fetchShareOf(bag.value / 100) * 100, fetches)]
  },
  'slippage.fetchGuess': (question) => {
    const [listed, bag] = grab(question.prompt, 'listed at # and is # of its pools')
    const [fetch, , fetches] = grab(
      question.why,
      'About #: .* that is # of the pools fetches about #'
    )

    const computed = listed.value * fetches.value / 100

    return [
      row('fetches', fetchShareOf(bag.value / 100) * 100, fetches),
      aboutRow('fetch', computed, fetch),
      {
        label: `right option is ${ fetch.text }`,
        isRight: rightTextOf(question).text === fetch.text
      }
    ]
  },
  'slippage.shareOfPools': (question) => {
    const [pools, listed] = grab(question.prompt, 'hold #, and .* is listed at #')
    const [, , share] = grab(question.why, '# out of # is #\\.')

    return [
      row('share', listed.value / pools.value * 100, share),
      row('right option', listed.value / pools.value * 100, rightTextOf(question))
    ]
  },
  'slippage.sameSale': (question) => {
    const [pools, first, second] = grab(
      question.prompt,
      'has # in its pools\\. A # sale .* than a # sale'
    )

    const [big, small] = [first, second].sort((a, b) => b.value - a.value)

    return [row('big sale', pools.value / 10, big), row('small sale', pools.value / 100, small)]
  },
  'slippage.slipShare': (question) => {
    const [pools, sale, share] = grab(question.prompt, 'hold #\\. You sell #, which is # of that')
    const [less] = grab(question.why, 'fetches about # less')
    const computed = (1 - fetchShareOf(share.value / 100)) * 100

    return [
      row('sale', pools.value * share.value / 100, sale),
      row('less', computed, less),
      row('right option', computed, rightTextOf(question))
    ]
  },
  'fees.roundTrip': (question) => {
    const [value, rate] = grab(question.prompt, 'buy # of .* with a # fee')
    const [, , fee, fees] = grab(question.why, '# of # is #, paid twice: #\\.')

    return [
      row('fee', value.value * rate.value / 100, fee),
      row('fees', fee.value * 2, fees),
      row('both rates at once', value.value * rate.value * 2 / 100, fees),
      row('right option', fee.value * 2, rightTextOf(question))
    ]
  },
  'fees.tenTrips': (question) => {
    const [trips, rate] = grab(question.prompt, 'in and out # times, with a # fee')
    const [swaps, , share] = grab(
      question.why,
      '# swaps, each keeping all but # of your money, take about #'
    )

    const computed = (1 - (1 - rate.value / 100) ** swaps.value) * 100

    return [
      row('swaps', trips.value * 2, swaps),
      row('share', computed, share),
      answerRow(question, computed)
    ]
  },
  'fees.mostFees': (question) => {
    const [rate] = grab(question.prompt, 'With a # fee')

    return grabAll(question.why, '# × # pays #').map(([trades, usd, fees]) => {
      return row('fees', trades.value * usd.value * rate.value / 100, fees)
    })
  },
  'fees.feeDollars': (question) => {
    const [value, rate] = grab(question.prompt, 'swap # of .* with a # fee')
    const [fee] = grab(question.why, 'of # is #\\.').slice(1)

    return [row('fee', value.value * rate.value / 100, fee), answerRow(question, fee.value)]
  },
  'fees.shareNotDollars': (question) => {
    const [rate, small, big] = grab(question.why, '# of \\$10 is #, of \\$1,000 #\\.')

    return [
      row('on $10', 10 * rate.value / 100, small),
      row('on $1,000', 1000 * rate.value / 100, big)
    ]
  },
  'newCoins.guessTop': (question) => topShareRows(question, 'worth #\\. Its top 10 wallets hold #'),
  'together.allFall': (question) => {
    const [fall] = grab(question.prompt, 'all 5 fall #')
    const source = '# down \\S+ is #\\. Had only one of them fallen, it would be #'
    const [, left, one] = grab(question.why, source)

    return [
      row('all fall', 500 * (1 - fall.value / 100), left),
      row('one falls', 500 - 100 * fall.value / 100, one),
      row('right option', left.value, rightTextOf(question))
    ]
  },
  'together.mixedDay': (question) => {
    const [fall, rise] = grab(question.prompt, '3 of them fall # and the other rises #')
    const source = '\\$150 down # is #, and \\$50 up # is #: #'
    const [, fallen, , risen, left] = grab(question.why, source)

    return [
      row('three fall', 150 * (1 - fall.value / 100), fallen),
      row('one rises', 50 * (1 + rise.value / 100), risen),
      row('in all', fallen.value + risen.value, left),
      row('right option', left.value, rightTextOf(question))
    ]
  },
  'stablecoins.worthAt': (question) => {
    const [price] = grab(question.prompt, 'At # a coin')
    const [, worth] = grab(question.why, '100 × # = #')

    return [
      row('worth', 100 * price.value, worth),
      row('right option', worth.value, rightTextOf(question))
    ]
  },
  'stablecoins.slipShare': (question) => {
    const [price] = grab(question.prompt, 'is at #\\. How far')
    const rows = pegGapRows(price, question.why)
    const [, gap] = grab(question.why, '= #, which is # of')

    return [...rows, row('right option', gap.value, rightTextOf(question))]
  },
  'time.threeUps': (question) => {
    const [rate] = grab(question.prompt, 'rises # three days')

    return threeStepsRows(question, rate.value)
  },
  'time.threeDowns': (question) => {
    const [rate] = grab(question.prompt, 'falls # three days')

    return threeStepsRows(question, -rate.value)
  },
  'time.liveThree': (question) => {
    const [move] = grab(question.prompt, '\\S+ is # today')

    return threeStepsRows(question, move.value)
  },
  'time.upDown': (question) => {
    const [rise, fall] = grab(question.prompt, 'rises # one day and falls # the next')
    const [high, , , end] = grab(question.why, 'up \\S+ is #, and # down # is #')
    const isBack = end.value === 100
    const label = `answer ${ question.answer } for an end of ${ end.text }`

    return [
      row('after the rise', 100 * (1 + rise.value / 100), high),
      row('after the fall', high.value * (1 - fall.value / 100), end),
      { label, isRight: question.answer === isBack }
    ]
  }
}

const isRowRight = (entry) => {
  if ('isRight' in entry) return entry.isRight
  if (entry.answer) return isAnswer(entry.answer, entry.computed)

  return isPrinted(entry.computed, entry.read)
}

const describeRow = (entry) => {
  if ('isRight' in entry) return entry.label
  if (entry.answer) return `${ entry.label } ${ entry.answer.answer }, sum ${ entry.computed }`

  return `${ entry.label } ${ entry.read.text }, sum ${ entry.computed }`
}

const SAMPLE_DAYS = Array.from({ length: 14 }, (_, index) => index + 1)

const SEEDS = Array.from({ length: 10 }, (_, index) => index)

const petsOn = (day) => Object.values(demoCardsOn(day)).map((card) => card.state)

const utcDayOf = (day) => `2026-12-${ String(day).padStart(2, '0') }`

// These fixtures and question seeds are identical in the coverage and arithmetic checks.
const HABITATS = [...SAMPLE_DAYS.map((day) => [day, petsOn(day)]), [1, []]]

// Every question each checked maker builds over the sample days, its own pets and, with no pets
// at all, the example pets.
const questionsOf = (id) => {
  const [key, name] = id.split('.')
  const make = LESSONS.find((lesson) => lesson.key === key)?.makers[name]
  if (!make) return []

  return HABITATS.flatMap(([day, pets]) => SEEDS.map((seed) => {
    return make(pets, utcDayOf(day), { rng: rngOf(`${ id }|${ day }|${ seed }`) })
  })).filter(Boolean)
}

/**
 * The sums each question gets wrong, as lines: "trims.quarter: rest $111.66, sum 111.67 in
 * <why>". A template that no longer reads is a problem too, so a change to the words is caught.
 */
const sumProblemsOf = (id, questions) => {
  const check = CHECKS[id]

  return questions.flatMap((question) => {
    const where = `in "${ question.prompt } ${ question.why }"`

    try {
      return check(question)
        .filter((entry) => !isRowRight(entry))
        .map((entry) => `${ id }: ${ describeRow(entry) } ${ where }`)
    } catch (error) {
      return [`${ id }: ${ error.message }`]
    }
  })
}

// The idea cards that print a sum, checked the same way.
const IDEA_CHECKS = {
  average: (idea) => {
    const [usd, price, coins] = grab(idea, '# of \\S+ at about # is # coins')

    return [row('coins', usd.value / price.value, coins)]
  },
  fees: (idea) => {
    const [value, rate, fees] = grab(idea, '# in and out at a # fee costs #')

    return [row('both fees', value.value * rate.value / 100 * 2, fees)]
  },
  stablecoins: (idea) => {
    const slips = grabAll(idea, 'is at # today, # (?:under|over) \\$1')

    return slips.flatMap(([price, gap]) => [row('off $1', Math.abs(1 - price.value) * 100, gap)])
  },
  time: (idea) => {
    const [move, after, added] = grab(idea, 'today, # each, would turn \\$100 into #, not #')
    const steps = [1, 2, 3].reduce((amounts) => {
      return [...amounts, toCents(amounts.at(-1) * (1 + move.value / 100))]
    }, [100])

    return [
      row('after 3 days', steps.at(-1), after),
      exactRow('added', 100 + 3 * move.value, added)
    ]
  }
}

const ideaProblemsOf = () => Object.entries(IDEA_CHECKS).flatMap(([key, check]) => {
  const habitats = [...SAMPLE_DAYS.map((day) => [day, petsOn(day)]), [1, []]]

  return habitats.flatMap(([day, pets]) => {
    const { idea } = lessonOf(key, pets, utcDayOf(day))

    try {
      return check(idea).filter((entry) => !isRowRight(entry)).map((entry) => {
        return `${ key }: ${ describeRow(entry) } in "${ idea }"`
      })
    } catch (error) {
      return [`${ key }: ${ error.message }`]
    }
  })
})

// A checked maker that is not a sum a player works out: the answer reads off the numbers
// (the lowest price buys the most) or follows from the idea.
const NOT_A_SUM = [
  'average.lower',
  'average.middle',
  'plans.bestWeek',
  'plans.lowBuysMore',
  'plans.belowMiddle',
  'holders.restMore',
  'tooBig.overHalf',
  'swings.biggerBag',
  'swings.sameSwing',
  'chasing.whyFull',
  'comebacks.needsMost',
  'slippage.fetchListed',
  'slippage.sameSale'
]

describe('every printed sum', () => {
  it('comes out on the idea cards too', () => {
    expect(ideaProblemsOf()).toEqual([])
  })

  // A round asks at most 2 sums and never two of one kind, so every checked sum has its kind.
  it('has a kind for every checked maker that is a sum', () => {
    const isUntagged = (id) => !SUM_KINDS[id] && !NOT_A_SUM.includes(id)
    const isStray = (id) => !LESSON_KEYS.includes(id.split('.')[0])
    const untagged = Object.keys(CHECKS).filter(isUntagged)
    const tagged = Object.keys(SUM_KINDS).filter(isStray)

    expect(untagged).toEqual([])
    expect(tagged).toEqual([])
  })

  it.each(Object.keys(CHECKS))('builds and checks the printed sums of %s on every seed', (id) => {
    const questions = questionsOf(id)
    const problems = sumProblemsOf(id, questions)

    expect(questions.length).toBeGreaterThan(0)
    expect([...new Set(problems)].slice(0, 30)).toEqual([])
  })

  it('rounds half up, the way a person does', () => {
    expect(isPrinted(0.035035 * 1, readOf('$0.03504'))).toBe(true)
    expect(isPrinted(1.365, readOf('$1.37'))).toBe(true)
    expect(isPrinted(1.375, readOf('$1.37'))).toBe(false)
  })
})

// The chained sums found on screen, in today's words: parts with other decimals than
// their total, or a total that is not the sum of the parts as printed. Each must fail.
describe('the chained sums found on screen', () => {
  const coinsGot = ({ first, second, firstCoins, secondCoins, total }) => ({
    prompt: `HRLD is about ${ first }. You spend $10 on it at that price and $10 when it costs ` +
      `${ second }. How many coins do you get?`,
    why: `$10 ÷ ${ first } = ${ firstCoins } and $10 ÷ ${ second } = ${ secondCoins }, so ` +
      `${ total } coins.`,
    options: [{ key: 'right', text: total }],
    answer: 'right'
  })

  const CHAINS = [
    ['584 and 292, so 876 (876.68 from the prices)', {
      first: '$0.01711',
      second: '$0.03422',
      firstCoins: '584',
      secondCoins: '292',
      total: '876'
    }],
    ['199 and 99.7, so 298.7', {
      first: '$0.05025',
      second: '$0.1003',
      firstCoins: '199',
      secondCoins: '99.7',
      total: '298.7'
    }],
    ['173 and 86.66, so 259.66', {
      first: '$0.0578',
      second: '$0.1154',
      firstCoins: '173',
      secondCoins: '86.66',
      total: '259.66'
    }],
    ['0.1684 and 0.08418, so 0.2526', {
      first: '$59.38',
      second: '$118.8',
      firstCoins: '0.1684',
      secondCoins: '0.08418',
      total: '0.2526'
    }]
  ]

  const wrongRowsOf = (id, question) => CHECKS[id](question).filter((entry) => !isRowRight(entry))

  it.each(CHAINS)('fails on %s', (_, numbers) => {
    expect(wrongRowsOf('average.coinsGot', coinsGot(numbers)).length).toBeGreaterThan(0)
  })

  it('fails on FALL, 2.22 times the coins said as 123% more', () => {
    const question = {
      prompt: 'FALL fell from about $0.20 to $0.09. How many more coins does the same meal buy ' +
        'at the new price?',
      why: '$0.20 ÷ $0.09 = 2.22, so the same dollars buy 2.22 times the coins: 123% more.',
      options: [{ key: 'right', text: '123%' }, { key: 'wrong1', text: '55%' }],
      answer: 'right'
    }

    expect(wrongRowsOf('dips.moreCoins', question).length).toBeGreaterThan(0)
  })

  // The tester's PCAT: $0.000049 to $0.000044 offered 9.4%, the pet's own day move, as the
  // tempting fall. From the printed prices the fall is 10.2%, still within 1.5 points of the
  // answer, so on a fall this small the wrong options are half and twice the answer.
  it('fails on a fall option that is not a mistake from the prices, or too near the answer', () => {
    const question = {
      prompt: 'PCAT fell from about $0.000049 to $0.000044. How many more coins does the same ' +
        'meal buy at the new price?',
      why: '$0.000049 ÷ $0.000044 = 1.11, so the same dollars buy 1.11 times the coins: 11% more.',
      options: [{ key: 'right', text: '11%' }, { key: 'wrong1', text: '9.4%' }],
      answer: 'right'
    }

    const nearOption = { key: 'wrong1', text: '10.2%' }
    const near = { ...question, options: [question.options[0], nearOption] }
    const fixedOptions = [{ key: 'wrong1', text: '5.5%' }, { key: 'wrong2', text: '22%' }]
    const fixed = { ...question, options: [question.options[0], ...fixedOptions] }
    const labelsOf = (asked) => wrongRowsOf('dips.moreCoins', asked).map((entry) => entry.label)
    const labelFor = (text) => `wrong option ${ text } is a mistake 1.5 points or more from 11%`

    expect(labelsOf(question)).toEqual([labelFor('9.4%')])
    expect(labelsOf(near)).toEqual([labelFor('10.2%')])
    expect(labelsOf(fixed)).toEqual([])
  })

  // The sample coins are cheap, so their coins come out whole. Priced like a big coin, a part
  // gets decimals: "0.1 and 0.05, so 0.15", never "0.1684 and 0.08418".
  it('prints the parts of a coin over $2 with the same decimals', () => {
    const PRICES = [2.5, 59.38, 118.8, 1234, 98_765]
    const make = LESSONS.find((lesson) => lesson.key === 'average').makers.coinsGot

    const problems = PRICES.flatMap((price) => SEEDS.flatMap((seed) => {
      const pets = petsOn(1).map((pet) => ({ ...pet, priceUsd: price }))
      const question = make(pets, utcDayOf(1), { rng: rngOf(`expensive|${ price }|${ seed }`) })

      return question
        ? wrongRowsOf('average.coinsGot', question).map((entry) => describeRow(entry))
        : [`$${ price }: not built`]
    }))

    expect([...new Set(problems)]).toEqual([])
  })

  it('passes the same sums done right', () => {
    const right = coinsGot({
      first: '$0.05',
      second: '$0.10',
      firstCoins: '200',
      secondCoins: '100',
      total: '300'
    })

    expect(wrongRowsOf('average.coinsGot', right)).toEqual([])
  })
})
