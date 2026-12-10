import { describe, expect, it } from 'vitest'
import { EARS, MARKINGS, TAILS } from '@/app/components/pet/hero/coinParts'
import { BRAND_HATS } from '@/app/components/pet/hero/things'
import { FAMOUS_MINTS, famousOf } from '@/app/components/pet/lib/famous'
import { paletteFor } from '@/app/components/pet/lib/genome'
import { markingOf } from '@/app/components/pet/pixel/body'
import { pixelLookOf } from '@/app/components/pet/pixel/look'
import { isDrawn } from '@/app/components/pet/pixel/species'
import { POPULAR_COINS } from '@/app/lib/popular'

const BONK = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
const COPYCAT = 'CopyBonk1111111111111111111111111111111111'

const PART_NAMES = { ears: EARS, tail: TAILS, marking: MARKINGS }

const rowsOf = () => FAMOUS_MINTS.map((mint) => [mint, famousOf({ address: mint })])

const isHex = (value) => /^#[0-9a-f]{6}$/.test(value)

describe('famousOf', () => {
  it('has a look for every coin in the popular habitat', () => {
    const isMissing = (mint) => !FAMOUS_MINTS.includes(mint)
    const missing = POPULAR_COINS.map((coin) => coin.mint).filter(isMissing)

    expect(missing).toEqual([])
  })

  it('goes by mint, so a copycat token with the same name is not the famous one', () => {
    const copycat = { address: COPYCAT, symbol: 'BONK', name: 'Bonk', seed: 7 }

    expect(famousOf(copycat)).toEqual({})
    expect(famousOf({ address: BONK }).species).toBe('dog')
  })

  it('leaves every other token as it was', () => {
    const pet = {
      address: COPYCAT,
      seed: 7,
      palette: ['#336699'],
      kind: { species: 'frog', items: [] }
    }

    const look = pixelLookOf(pet)

    expect(paletteFor(pet)).toEqual(['#336699'])
    expect(look.species).toBe('frog')
    expect(look.famous).toEqual({})
  })

  it.each(rowsOf())('only uses parts, hats and colours that exist (%s)', (mint, row) => {
    const parts = Object.entries(row.parts ?? {})
    const unknown = parts.filter(([part, name]) => !PART_NAMES[part]?.[name])

    expect(unknown).toEqual([])
    expect((row.palette ?? []).every(isHex)).toBe(true)
    if (row.species) expect(isDrawn(row.species)).toBe(true)
    if (row.hat) expect(BRAND_HATS[row.hat]).toBeDefined()
    if (row.ears) expect(row.ears === 'cream' || isHex(row.ears)).toBe(true)
  })
})

describe('BRAND_HATS', () => {
  it.each(Object.entries(BRAND_HATS))('draws %s as a neat rectangle', (name, hat) => {
    const widths = new Set(hat.rows.map((row) => row.length))

    expect(widths.size).toBe(1)
  })
})

describe('the orca marking', () => {
  it('gives an orca a white belly and a white patch each side', () => {
    const halves = [3, 5, 6, 7, 7, 8, 8, 8, 8, 8, 7, 7, 6, 5, 3]

    const body = {
      top: 0,
      middle: 10,
      halves,
      cells: halves.flatMap((half, y) => Array.from({ length: half * 2 + 1 }, (_, i) => [
        10 - half + i,
        y,
        'body'
      ])),
      leftAt: (y) => 10 - halves[y],
      rightAt: (y) => 10 + halves[y]
    }

    const white = markingOf(body, 'orca')

    expect(white.length).toBeGreaterThan(20)
    expect(white.every(([, , tone]) => tone === 'white')).toBe(true)
    expect(white.some(([x]) => x < 10)).toBe(true)
    expect(white.some(([x]) => x > 10)).toBe(true)
  })
})
