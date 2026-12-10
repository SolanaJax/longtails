import { describe, expect, it } from 'vitest'
import { hexToHsl, hueDistance } from '@/app/components/pet/lib/colour'
import { coloursOf, paletteFor } from '@/app/components/pet/lib/genome'

// Palettes that paletteFromImage gives for the real logos, strongest colour first.
const LOGO_PALETTES = {
  bonk: ['#f19002', '#fdd003', '#f3aa4e', '#b56e15', '#764e29'],
  usdc: ['#0951be', '#598ad3', '#fafbfd', '#98b6e3'],
  mew: ['#ee1c24', '#f4b8d2', '#fcfcfc', '#e84b51', '#ec8c90'],
  pengu: ['#eff9fb', '#8cb4fd', '#6e91d1', '#54688f', '#cad0d0'],
  pyth: ['#e6dafe', '#171627', '#484459', '#9790aa'],
  wif: ['#a6998c', '#8b7355', '#eaad8f', '#4e3118', '#110e09'],
  trump: ['#ead58e', '#0c0c0c', '#b6a772', '#716a4e', '#f1eed3'],
  fartcoin: ['#141414', '#423c42', '#1b1c1b'],
  goat: ['#040505', '#29322e', '#060706'],
  whiteLogo: ['#ffffff', '#f4f4f4', '#d9d9d9']
}

// The hue a person would name: orange, blue, red and so on.
const EXPECTED_HUES = [
  ['bonk', 36],
  ['usdc', 216],
  ['mew', 358],
  ['pengu', 218],
  ['pyth', 260],
  ['wif', 33],
  ['trump', 46]
]

const bodyOf = (name) => hexToHsl(coloursOf(LOGO_PALETTES[name], 1).body)

describe('coloursOf', () => {
  it.each(EXPECTED_HUES)('gives %s a body in its brand hue', (name, hue) => {
    expect(hueDistance(bodyOf(name).h, hue)).toBeLessThan(8)
  })

  it('keeps a strong brand colour strong', () => {
    const bonk = bodyOf('bonk')
    const usdc = bodyOf('usdc')

    expect(bonk.s).toBeGreaterThan(0.7)
    expect(usdc.s).toBeGreaterThan(0.7)
    expect(usdc.l).toBeLessThan(0.6)
  })

  it('gives black logos a grey body and white logos a light one', () => {
    for (const name of ['fartcoin', 'goat']) {
      expect(bodyOf(name).s).toBeLessThan(0.1)
      expect(bodyOf(name).l).toBeLessThan(0.6)
    }

    expect(bodyOf('whiteLogo').s).toBeLessThan(0.25)
    expect(bodyOf('whiteLogo').l).toBeGreaterThan(0.8)
  })

  it('gives the same colours to every seed with the same logo', () => {
    expect(coloursOf(LOGO_PALETTES.bonk, 1).body).toBe(coloursOf(LOGO_PALETTES.bonk, 99).body)
  })

  it('picks a colour from the seed when there is no logo', () => {
    expect(coloursOf(null, 1).body).not.toBe(coloursOf(null, 2).body)
  })
})

describe('paletteFor', () => {
  it('uses the known colours of a big coin by its mint', () => {
    const sol = paletteFor({ address: 'So11111111111111111111111111111111111111112' })

    expect(hexToHsl(sol[0]).h).toBeGreaterThan(260)
  })

  it('waits in grey while a logo is still being read', () => {
    const waiting = paletteFor({ address: 'x', imageUrl: 'https://example.com/a.png' })

    expect(hexToHsl(coloursOf(waiting, 1).body).s).toBeLessThan(0.25)
    expect(paletteFor({ address: 'x' })).toBeNull()
    expect(paletteFor({ address: 'x', palette: ['#123456'] })).toEqual(['#123456'])
  })
})
