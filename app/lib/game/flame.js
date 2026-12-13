const PRIZES = { 3: 1, 7: 1, 14: 1, 30: 2, 60: 3, 100: 5 }

export const FLAME_MILESTONES = Object.keys(PRIZES).map(Number)

export const flamePrize = (days) => PRIZES[days] ?? 0

export const prizeLine = (days) => {
  const treats = flamePrize(days)

  return `+${ treats } ${ treats === 1 ? 'treat' : 'treats' }`
}
