import { drawExpression, expressionOf } from '@/app/components/pet/sprite/expression'
import { gesturing } from '@/app/components/pet/sprite/gestures'
import { poseOf } from '@/app/components/pet/lib/pose'
import { hashString } from '@/app/components/pet/lib/random'
import { pixelLookOf } from '@/app/components/pet/pixel/look'
import { SHARED } from '@/app/components/pet/pixel/tone'
import { wornLook } from '@/app/components/pet/wear'
import { paintOf, pixelsOf } from '@/app/components/pet/sprite/colour'
import { extras, identity, wardrobe } from '@/app/components/pet/sprite/details'
import { actionOf, frameAt } from '@/app/components/pet/sprite/steps'

const MOVING = new Set(['walk', 'run', 'skip', 'toddle', 'door', 'turn', 'air', 'takeoff', 'land'])
const POST = 4
const LAST_COLUMN = 43 - POST
const MIDDLE = 22

// At icon size the face occupies 24 cells, including the ear roots.
const PORTRAIT_Y = {
  dog: 17, cat: 16, bunny: 21, frog: 23, robot: 16,
  alien: 18, fox: 17, plain: 19, bird: 20, dragon: 18,
  penguin: 17, pig: 22, bull: 22, bear: 17, panda: 17,
  monkey: 18, fish: 23, egg: 27, ghost: 19
}

const outfitOf = (look, pose, wear) => {
  const special = [wear].flat().filter((item) => ['glasses', 'leash', 'collar'].includes(item))
  const items = [...look.items, look.wear, look.neck, ...special].filter(Boolean)

  if (pose.has('leash')) items.push('leash')
  if (look.famous.hat && wear == null) items.push('hat')

  return [...new Set(items)]
}

export const speciesOf = (state) => {
  if (state?.stage === 'egg' || state?.stage === 'ghost') return state.stage

  return pixelLookOf(state || {}).species || 'plain'
}

const framesFor = (art, action) => {
  if (action === 'run') return art.run ?? art.walk

  return art[action] ?? art.rest
}

export const actorFor = (props, art) => {
  const { wear, size = 160 } = props
  const state = props.state || {}
  const pose = poseOf({ ...props, state })
  const look = wornLook(pixelLookOf(state), wear)
  const kind = pose.ghost || pose.stage === 'egg' ? pose.stage : look.species || 'plain'
  const icon = size < 88
  const portrait = icon && !pose.eating && !pose.reacting
  const hasFace = kind !== 'egg' && kind !== 'ghost'
  const showMood = hasFace && pose.mood !== 'calm'
  const idle = showMood ? pose.mood : 'rest'
  const action = portrait ? idle : actionOf(pose, props)
  const landing = action === 'land' && ['baby', 'kid'].includes(pose.stage)
  const contact = pose.stage === 'baby' ? art.toddle : art.skip
  const frames = landing ? contact : framesFor(art, action)
  const offset = hashString([kind, state.seed, state.address, state.symbol].join('/')) % 24

  const front = ['rest', 'kid', 'baby', 'unwell', pose.mood].includes(action)
  const expression = front && hasFace ? expressionOf(state, pose.mood) : null

  const actor = {
    kind, pose, look, action, frames, offset, icon,
    expression,
    tones: paintOf(state, pose, look),
    items: outfitOf(look, pose, wear)
  }

  return landing ? gesturing(actor, [0, 0, -2]) : actor
}

export const indexOf = ({ action, frames, kind, offset, icon }, tick) => {
  if (icon || frames.length === 1) return 0
  if (kind === 'ghost') return Math.floor((tick + offset) / 3) % 4
  if (kind === 'egg') return [0, 1, 2, 3][Math.max(0, (tick + offset) % 22 - 18)]

  return frameAt(action, tick, offset) % frames.length
}

export const pictureOf = (actor, index) => {
  const { kind, pose, look, tones, action, frames, icon, items } = actor
  const frame = frames[index]
  const grid = new Map()
  const cy = PORTRAIT_Y[kind]
  const [centerX, eyeY, , drop] = frame.eye
  const centerY = Math.max(cy, eyeY + drop - 7)
  const through = action === 'door'
  const put = (x, y, colour) => {
    const a = through ? Math.min(LAST_COLUMN, Math.max(POST, x)) : x
    const b = y
    if (a < 0 || a >= 44 || b < 0 || b >= 44) return
    if (icon && (Math.abs(a - centerX + 0.5) > 12 || Math.abs(b - centerY + 0.5) > 12)) return

    grid.set(b * 44 + a, [a, b, colour])
  }

  const colours = {
    ...SHARED, accent: tones.a, accentLight: tones.Y, accentShade: tones.A, line: tones.k
  }

  const add = (cells) => {
    for (const [x, y, slot] of cells) put(x, y, colours[slot] ?? slot)
  }

  pixelsOf(frame, tones, null, put)
  if (kind === 'plain') add(identity(look, frame, tones, action))
  if (!icon && !MOVING.has(action)) add(extras(pose, look, frame, actor.phase ?? index))
  if (actor.expression) drawExpression(actor, frame, put)
  add(wardrobe(items, frame, look))

  return {
    cells: [...grid.values()],
    center: icon ? [centerX, centerY] : [MIDDLE, MIDDLE],
    width: icon ? 24 : 44,
    shadow: icon || action === 'air' ? 0 : frame.shadow
  }
}
