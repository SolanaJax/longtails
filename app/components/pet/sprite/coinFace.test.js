import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { coinAt, faceOf } from '@/app/components/pet/sprite/coinFace'
import { actorOf } from '@/app/components/pet/sprite/scene'
import { COINS, stateOf } from '@/app/components/pet/sprite/colour'
import { StaticPet } from '@/app/components/pet/sprite/StaticPet'
import { detailOf, withDetail } from '@/app/lib/logoDetail'
import { codeOf } from '@/app/lib/share/payload'
import { cardViewOf } from '@/app/lib/share/view'

const checkers = (size) => ({
  size,
  rows: Array.from({ length: size }, (_, i) => (i % 2 ? '10' : '01').repeat(size / 2)),
  colours: ['#000000', '#ffffff']
})

const logo = withDetail(checkers(20), checkers(32))

it('round trips the larger picture with transparency, keeping the small one intact', () => {
  const fine = checkers(32)
  fine.rows[3] = '012345..'.repeat(4)
  fine.colours.push('#321456', '#454545', '#787878', '#cccccc')
  const packed = withDetail(checkers(20), fine)

  expect(packed.detail.dots).toHaveLength(512)
  expect(detailOf(packed)).toEqual(fine)
  expect(packed.rows).toEqual(checkers(20).rows)
  expect(detailOf({ detail: { ...packed.detail, dots: '!'.repeat(512) } })).toBeNull()
})

it.each([[2, 20], [3, 32], [5, 32]])('keeps every pixel at scale %i', (unit, side) => {
  const { paths } = faceOf({ logo }, unit)
  const commands = paths.map(({ d }) => d).join('')

  expect(commands.split('M')).toHaveLength(side * side + 1)
  expect(commands).not.toMatch(/\.|[hv]0/)
})

it('draws all 400 pixels of older pictures at an odd scale', () => {
  const { paths } = faceOf({ logo: checkers(20) }, 3)

  expect(paths[0].d.split('M')).toHaveLength(201)
  expect(paths[0].d).toContain('M-15 -15h2v2')
})

it('carries the tag upright in both directions and sets it down to sleep', () => {
  const state = { ...stateOf('dog', COINS[0]), logoPixels: logo }
  const actor = actorOf({ state, travel: true })
  const render = (west) => renderToStaticMarkup(createElement(StaticPet, {
    state, size: 132, west, tick: 2, travel: true
  }))

  expect(render(false)).toContain('data-coin')
  expect(render(false)).not.toContain('scale(-1 1)')
  expect(render(true).split('scale(-1 1)')).toHaveLength(3)
  for (const [i, frame] of actor.frames.entries()) {
    const [x, y] = coinAt(actor, i)
    expect(x + 7).toBeLessThan(frame.eye[0])
    expect(y).toBe(frame.neck[2])
  }
  expect(coinAt({ ...actor, action: 'sleep' }, 0)).toEqual([9, 34])
  expect(coinAt({ ...actor, icon: true }, 0)).toBeNull()
})

it('recovers the SOL logo locally from a visit code with no wallet', () => {
  const pet = {
    mint: 'So11111111111111111111111111111111111111112',
    species: null, hue: 200, letter: 'S', stage: 'adult', mood: 'happy', wear: null, level: 2
  }

  const view = cardViewOf(codeOf({ kind: 'visit', pet, from: 'AQEBAQEB' }))

  expect(view.wallet).toBeNull()
  expect(detailOf(view.pet.logoPixels).size).toBe(32)
})
