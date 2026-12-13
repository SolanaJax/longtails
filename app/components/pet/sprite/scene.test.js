import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { FAMOUS_MINTS } from '@/app/components/pet/lib/famous'
import { HEAD_WEARS } from '@/app/components/pet/wear'
import { StaticPet } from '@/app/components/pet/sprite/StaticPet'
import { COINS, stateOf } from '@/app/components/pet/sprite/colour'
import { BOARDS, SETS } from '@/app/components/pet/sprite/motion'
import { actorOf, indexOf, pictureOf } from '@/app/components/pet/sprite/scene'
import { wardrobe } from '@/app/components/pet/sprite/details'

const state = stateOf('dog', COINS[0])
const dog = (changes, props) => actorOf({ state: { ...state, ...changes }, ...props })
const phases = (actor) => Array.from({ length: 24 }, (_, i) => indexOf(actor, i))
const items = [...HEAD_WEARS, 'shades', 'glasses', 'leash', 'scarf', 'collar']

it('keeps phase for one pet and varies the blinking between residents', () => {
  expect(phases(dog())).toEqual(phases(dog()))
  const starts = COINS.map(({ seed }) => phases(dog({ seed })).indexOf(2))

  expect(new Set(starts).size).toBeGreaterThan(1)
})

it('routes the existing inputs to the right animation', () => {
  expect(dog({ stage: 'baby' }, { travel: true }).frames).toBe(SETS.dog.art.toddle)
  expect(dog({ conditions: ['asleep'] }).action).toBe('sleep')
  expect(dog({ appetite: { level: 'sick' } }).action).toBe('sick')
  expect(dog({ health: 19 }).action).toBe('unwell')
  expect(dog({ mood: 'sad' }, { reacting: true }).action).toBe('pat')
  expect(dog({}, { sulking: true }).action).toBe('sulk')
  expect(dog({}, { sulking: true, meal: { size: 'meal' } }).action).toBe('chew')
})

it.each(['egg', 'ghost'])('keeps the four %s idles even when travelling', (stage) => {
  const actor = dog({ stage }, { travel: true })

  expect(actor.frames).toBe(SETS[stage].art.rest)
  expect(new Set(phases(actor)).size).toBe(4)
})

it.each(BOARDS)('draws $name at icon and card sizes without a clock or browser', ({ name }) => {
  const state = stateOf(name.toLowerCase(), COINS[0])
  const icon = pictureOf(actorOf({ state, size: 24 }), 0)
  const [x, y] = icon.center
  const inside = ([a, b]) => a >= x - 12 && a < x + 12 && b >= y - 12 && b < y + 12
  const html = renderToStaticMarkup(createElement(StaticPet, { state, size: 320 }))

  expect(icon.cells.every(inside)).toBe(true)
  expect(icon.cells.length).toBeGreaterThan(120)
  expect(html).toContain('<path')
  expect(html).not.toMatch(/<style|undefined|NaN|animation/)
})

const onGrid = ([x, y]) => x >= 0 && x < 44 && y >= 0 && y < 44

it.each(BOARDS)('fits every accessory on all $name frames', ({ art, name }) => {
  const { look } = actorOf({ state: stateOf(name.toLowerCase(), COINS[0]) })
  for (const frame of Object.values(art).flat()) {
    for (const item of items) {
      const cells = wardrobe([item], frame, look)
      if (!cells.length || !cells.every(onGrid)) throw Error(`${ name } ${ item } ${ frame.hat }`)
    }
  }
})

it('uses the known mint for the orange dog and the knit cap', () => {
  const known = FAMOUS_MINTS.map((address) => dog({ address, kind: {} }))
  const orange = known.find(({ look }) => look.famous.palette?.[0] === '#f19002')
  const knit = known.find(({ look }) => look.famous.hat === 'knit')

  expect(orange.kind).toBe('dog')
  expect(knit.items).toContain('hat')
  expect(dog({ kind: {}, symbol: 'BONK' }).kind).toBe('plain')
})

it.each(['walk', 'door', 'turn', 'skip', 'toddle', 'run', 'air', 'takeoff', 'land'])(
  'leaves a dog’s bone off every %s frame',
  (action) => {
    const hungry = { appetite: { level: 'peckish' } }
    const plain = dog({}, { action })
    const fed = dog(hungry, { action })

    expect(pictureOf(dog(hungry), 0)).not.toEqual(pictureOf(dog({}), 0))
    plain.frames.forEach((frame, i) => {
      expect(pictureOf(fed, i)).toEqual(pictureOf(plain, i))
    })
  }
)

it.each([48, 56, 64, 72, 80, 87, 88, 96, 132])('uses whole cells at %i px', (size) => {
  const html = renderToStaticMarkup(createElement(StaticPet, { state, size }))
  const side = Number(html.match(/viewBox="[^ ]+ [^ ]+ ([^ ]+)/)[1])
  const cells = size < 88 ? 24 : 44

  expect(size / side).toBeCloseTo(Math.floor(size / cells))
  expect(size / side).toBeGreaterThanOrEqual(2)
})
