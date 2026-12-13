import { pixelLookOf } from '@/app/components/pet/pixel/look'
import { paletteOf, SHARED } from '@/app/components/pet/pixel/tone'
import { leashOf } from '@/app/components/pet/pixel/props'
import { wearOf } from '@/app/components/pet/pixel/wear'
import { hashString } from '@/app/components/pet/lib/random'

export const COINS = [
  { name: 'Iris', seed: 17, palette: ['#8850eb', '#ffc444'], wear: null },
  { name: 'Citrus', seed: 22, palette: ['#ff8324', '#308b83'], wear: 'hat' },
  { name: 'Pearl', seed: 30, palette: ['#ababac', '#ecebe9'], wear: 'collar' }
]

export const stateOf = (species, coin) => ({
  ...coin,
  kind: { species },
  stage: ['egg', 'ghost'].includes(species) ? species : 'adult',
  health: 99,
  mood: 'calm',
  symbol: coin.name.slice(0, 1)
})

export const paintOf = (state, pose, look = pixelLookOf(state)) => {
  const { base, accent, famous } = look
  const change = {
    ...famous.body,
    sick: pose?.face.green ? 1 : (pose?.health.sickness ?? 0),
    grey: state.stage === 'elder' ? 0.8 : 0,
    pale: pose?.has('thin') ? 1 : 0
  }

  const body = paletteOf(base, change)
  const shade = paletteOf(base, { ...change, dusk: 0.65 })
  const trim = famous.fins === 'body' ? body : paletteOf(accent)
  const seed = state.seed ?? state.address
  const marked = (typeof seed === 'number' ? seed : hashString(seed)) % 3
  const { cream, white, blush, tongue, red, gold, goldLight, orange } = SHARED

  return {
    k: '#251a32', K: body.line, i: '#805463',
    h: body.light, b: body.body, s: body.shade, d: body.deep, n: shade.deep,
    m: famous.marking === 'orca' ? white : [body.shade, shade.deep, cream][marked],
    M: [body.deep, body.line, SHARED.bone][marked],
    a: trim.body, A: trim.deep,
    w: white, c: cream, u: '#ebc698', U: '#b67a62', v: '#917181',
    p: blush, t: tongue, r: red, o: SHARED.mouth,
    g: gold, Y: goldLight, j: orange, J: '#b45426',
    f: '#4a435d', F: '#77708d', z: '#242338', Z: '#353956',
    q: '#7cfaff', Q: '#24b6ce'
  }
}

export const wearPixels = ({ hat, neck }, wear) => {
  if (wear === 'hat') return wearOf('hat', { middle: hat[0], top: hat[1] })
  if (wear !== 'collar') return []

  const [left, right, y] = neck
  const middle = Math.round((left + right) / 2)
  const body = { middle, leftAt: () => left - 1, rightAt: () => right + 1 }

  const band = leashOf({ body, y }).filter(([x]) => x <= right)
  const curve = band.map(([x, row, slot]) => {
    const lift = x < left + 2 || x > right - 2 ? 1 : 0

    return [x, row - lift, slot]
  })

  const rim = curve.slice(0, -1).map(([x, row]) => [x, row + 1, 'redDeep'])

  return [...rim, ...curve, [middle - 1, y + 1, 'goldLight'], [middle, y + 2, 'orange']]
}

export const pixelsOf = (frame, tones, wear, put) => {
  frame.rows.forEach((row, y) => {
    for (const [x, slot] of [...row].entries()) {
      if (slot !== '.') put(frame.x + x, frame.y + y, tones[slot])
    }
  })

  for (const [x, y, slot] of wearPixels(frame, wear)) put(x, y, SHARED[slot])
}
