import { describe, expect, it } from 'vitest'
import {
  EAR_KINDS,
  MARKING_KINDS,
  plainCreatureOf,
  TAIL_KINDS
} from '@/app/components/pet/hero/coin'
import { DOG } from '@/app/components/pet/hero/dog'
import { heroSceneOf } from '@/app/components/pet/hero/scene'
import { poseOf } from '@/app/components/pet/lib/pose'
import { pixelLookOf } from '@/app/components/pet/pixel/look'
import { CLASSIC } from '@/app/components/pet/pixel/scale'
import { sceneOf } from '@/app/components/pet/pixel/scene'
import { PIXEL_SPECIES } from '@/app/components/pet/pixel/species'
import {
  HEAD_WEARS,
  isWear,
  NECK_WEARS,
  PLAN_WEARS,
  SCHOOL_WEARS,
  SHARE_WEARS,
  WEARS,
  wornLook
} from '@/app/components/pet/wear'
import { dog, PLAIN_LOOKS, plainOf } from '@/app/lab/hero/states'
import { samplePet } from '@/app/lab/samples'

const appetite = (level) => ({ level, reason: '' })

// The bond looks, the school looks and the plan look: every body draws all of them.
const LOOKS = [...WEARS, ...SCHOOL_WEARS, ...PLAN_WEARS]

// One state for every drawing and every thing that shares the head with a look.
const STATES = [
  { name: 'sitting', options: { mood: 'happy' } },
  { name: 'asleep', options: { conditions: ['asleep'] } },
  { name: 'sulking', options: { mood: 'sad' }, props: { sulking: true } },
  { name: 'petted', options: { mood: 'happy' }, props: { reacting: true } },
  { name: 'sick', options: { mood: 'sad', appetite: appetite('sick') } },
  { name: 'eating', options: { appetite: appetite('peckish') }, props: { meal: 'snack' } },
  { name: 'unwell', options: { health: 20 } },
  { name: 'crowd', options: { mood: 'ecstatic', conditions: ['crowd'] } },
  { name: 'kid', options: { stage: 'kid', mood: 'happy' } },
  { name: 'baby', options: { stage: 'baby', mood: 'happy' } },
  { name: 'baby asleep', options: { stage: 'baby', conditions: ['asleep'] } },
  { name: 'elder', options: { stage: 'elder' } },
  { name: 'egg', options: { stage: 'egg' } },
  { name: 'ghost', options: { stage: 'ghost' } }
]

const poseFor = (pet, { meal, ...props } = {}) => {
  return poseOf({ state: pet, meal: meal ? { size: meal, key: 1 } : null, ...props })
}

const keyOf = ([x, y]) => `${ x },${ y }`

const spotsOf = (cells) => new Set(cells.map(keyOf))

const isInside = (size) => ([x, y]) => x >= 0 && y >= 0 && x < size && y < size

// The eyes and the mouth: the ink and the shine drawn on the head.
const isFaceTone = ([, , tone]) => tone === 'ink' || tone === 'shine'

describe('the looks', () => {
  it('keep the bond ladder at nine, with the seven school looks and the plan look apart', () => {
    expect(WEARS).toHaveLength(9)
    expect(SCHOOL_WEARS).toEqual([
      'gradCap',
      'detective',
      'chefHat',
      'captain',
      'nightcap',
      'hardHat',
      'wizardHat'
    ])

    expect(PLAN_WEARS).toEqual(['calendarHat'])
    expect(SHARE_WEARS).toEqual(['scarf'])
    expect(NECK_WEARS.every(isWear)).toBe(true)
    expect(HEAD_WEARS).not.toContain('scarf')

    expect(LOOKS.every(isWear)).toBe(true)
    expect(isWear('none')).toBe(false)
  })
})

describe('wornLook', () => {
  const look = { species: 'cat', items: ['hat', 'glasses', 'other'] }

  it('keeps what the kind wears when no look is set', () => {
    expect(wornLook(look, null)).toBe(look)
    expect(wornLook(look, undefined)).toBe(look)
  })

  it('takes the kind\'s hat, crown and glasses off for a look, or for none', () => {
    expect(wornLook(look, 'bow')).toEqual({ ...look, items: ['other'], wear: 'bow' })
    expect(wornLook(look, 'none')).toEqual({ ...look, items: ['other'], wear: null })
  })

  it('keeps the kind\'s hat with the scarf, which goes on the neck', () => {
    expect(wornLook(look, 'scarf')).toEqual({ ...look, wear: null, neck: 'scarf' })
  })

  it('wears a look on the head and the scarf at once', () => {
    const both = { ...look, items: ['other'], wear: 'beanie', neck: 'scarf' }

    expect(wornLook(look, ['beanie', 'scarf'])).toEqual(both)
    expect(wornLook(look, ['scarf', 'beanie'])).toEqual(both)
  })
})

// The hand-drawn dog and all 100 plain pets.
const PLAIN_MIXES = EAR_KINDS.flatMap((ears) => TAIL_KINDS.flatMap((tail) => {
  return MARKING_KINDS.map((marking) => ({ ears, tail, marking }))
}))

const [usdc] = PLAIN_LOOKS

const BODIES = [
  { name: 'dog', creature: DOG, make: dog },
  ...PLAIN_MIXES.map((parts) => ({
    name: `plain ${ parts.ears } ${ parts.tail } ${ parts.marking }`,
    creature: plainCreatureOf(parts),
    make: plainOf(usdc)
  }))
]

const heroOf = ({ creature, make }, { options, props }, wear = null) => {
  const pet = make(options)
  const look = pixelLookOf(pet)

  return heroSceneOf({
    pose: poseFor(pet, props),
    items: look.items,
    creature,
    logo: look.logo,
    wear
  })
}

const wearCellsOf = (scene) => scene.upper.find(({ key }) => key === 'wear')?.cells ?? []

describe('looks on the hand-drawn pets', () => {
  it('draw every look on every body, inside the picture', () => {
    BODIES.forEach((body) => LOOKS.forEach((wear) => {
      const cells = wearCellsOf(heroOf(body, STATES[0], wear))

      expect(cells.length, `${ body.name } ${ wear }`).toBeGreaterThan(10)
      expect(cells.every(isInside(32)), `${ body.name } ${ wear }`).toBe(true)
    }))
  })

  // One test per state, so each stays well inside the time limit on a busy machine.
  STATES.forEach((state) => {
    it(`never cover the eyes, the mouth or the coin: ${ state.name }`, () => {
      BODIES.forEach((body) => {
        const bare = heroOf(body, state)
        const face = spotsOf(bare.upper[0].cells.filter(isFaceTone))
        const coin = spotsOf(bare.coin?.cells ?? [])

        LOOKS.forEach((wear) => {
          const scene = heroOf(body, state, wear)
          const cells = wearCellsOf(scene)
          const name = `${ body.name } ${ state.name } ${ wear }`
          const onFace = wear === 'shades' ? [] : cells.filter((cell) => face.has(keyOf(cell)))

          expect(onFace, name).toEqual([])
          expect(cells.filter((cell) => coin.has(keyOf(cell))), name).toEqual([])
          expect(cells.every(isInside(32)), name).toBe(true)
          expect(scene.coin, name).toEqual(bare.coin)
        })
      })
    })
  })

  it('show nothing on eggs and ghosts', () => {
    const [dogBody] = BODIES
    const plainBody = BODIES[1]
    const hidden = STATES.filter(({ name }) => ['egg', 'ghost'].includes(name))

    hidden.forEach((state) => LOOKS.forEach((wear) => {
      expect(heroOf(dogBody, state, wear)).toEqual(heroOf(dogBody, state))
      expect(heroOf(plainBody, state, wear)).toEqual(heroOf(plainBody, state))
    }))
  })

  it('hide the shades on the back view and the headphones on a baby', () => {
    const [body] = BODIES
    const [sulking] = STATES.filter(({ name }) => name === 'sulking')
    const [baby] = STATES.filter(({ name }) => name === 'baby')

    expect(wearCellsOf(heroOf(body, sulking, 'shades'))).toEqual([])
    expect(wearCellsOf(heroOf(body, baby, 'headphones'))).toEqual([])
  })

  it('take the ice pack\'s place, except the shades', () => {
    const [body] = BODIES
    const [sick] = STATES.filter(({ name }) => name === 'sick')

    expect(heroOf(body, sick).headThing).toBe('icePack')
    expect(heroOf(body, sick, 'shades').headThing).toBe('icePack')
    expect(heroOf(body, sick, 'bow').headThing).toBe(null)
  })
})

// Every animal still drawn on the classic grid. Its egg has a drawing of its own (pixel/egg.js)
// that wears nothing.
const CLASSICS = Object.keys(PIXEL_SPECIES).filter((species) => {
  return !['dog', 'plain'].includes(species)
})

const CLASSIC_STATES = STATES.filter(({ name }) => name !== 'egg')

const classicOf = (species, { options, props }, wear = null) => {
  const pet = { ...samplePet({ seed: 11, ...options }), kind: { species, items: [] } }
  const look = wornLook(pixelLookOf(pet), wear)

  return sceneOf({ pose: poseFor(pet, props), look })
}

const layerOf = (scene, key) => scene.upper.find((layer) => layer.key === key)?.cells ?? []

// The look's cells: what the items layer has that it has bare.
const classicWearOf = (scene, bare) => {
  const was = new Set(layerOf(bare, 'items').map((cell) => cell.join()))

  return layerOf(scene, 'items').filter((cell) => !was.has(cell.join()))
}

describe('looks on the classic animals', () => {
  it('draw every look on every animal, inside the picture', () => {
    CLASSICS.forEach((species) => {
      const bare = classicOf(species, STATES[0], 'none')

      LOOKS.forEach((wear) => {
        const cells = classicWearOf(classicOf(species, STATES[0], wear), bare)

        expect(cells.length, `${ species } ${ wear }`).toBeGreaterThan(5)
        expect(cells.every(isInside(CLASSIC.SCENE)), `${ species } ${ wear }`).toBe(true)
      })
    })
  })

  it('never cover the eyes or the mouth, in any pose (the shades only the mouth)', () => {
    CLASSICS.forEach((species) => CLASSIC_STATES.forEach((state) => {
      const bare = classicOf(species, state, 'none')
      const mouth = spotsOf(layerOf(bare, 'mouth'))
      const face = spotsOf([...layerOf(bare, 'eyes'), ...layerOf(bare, 'mouth')])

      LOOKS.forEach((wear) => {
        const cells = classicWearOf(classicOf(species, state, wear), bare)
        const name = `${ species } ${ state.name } ${ wear }`
        const covered = wear === 'shades' ? mouth : face

        expect(cells.filter((cell) => covered.has(keyOf(cell))), name).toEqual([])
        expect(cells.every(isInside(CLASSIC.SCENE)), name).toBe(true)
      })
    }))
  })

  it('go behind eyes on top of the head, so even a tall hat never covers them', () => {
    const eyesHigh = CLASSICS.filter((species) => PIXEL_SPECIES[species].face === 'wide')

    expect(eyesHigh).toContain('frog')

    eyesHigh.forEach((species) => CLASSIC_STATES.forEach((state) => {
      const bare = classicOf(species, state, 'none')
      const isEye = ([, y]) => y < bare.body.top
      const eyes = spotsOf(layerOf(bare, 'upper').filter(isEye))

      LOOKS.filter((wear) => wear !== 'shades').forEach((wear) => {
        const cells = classicWearOf(classicOf(species, state, wear), bare)
        const name = `${ species } ${ state.name } ${ wear }`

        expect(cells.filter((cell) => eyes.has(keyOf(cell))), name).toEqual([])
      })
    }))
  })

  it('show nothing on ghosts', () => {
    const [ghost] = STATES.filter(({ name }) => name === 'ghost')

    CLASSICS.forEach((species) => LOOKS.forEach((wear) => {
      const scene = JSON.stringify(classicOf(species, ghost, wear))

      expect(scene).toBe(JSON.stringify(classicOf(species, ghost, 'none')))
    }))
  })
})

// The scarf goes on the neck, so it is drawn on its own layer, with or without a hat.
const NECK_STATES = STATES.filter(({ name }) => !['egg', 'ghost'].includes(name))

const heroNeckOf = ({ creature, make }, { options, props }, worn) => {
  const pet = make(options)
  const look = wornLook(pixelLookOf(pet), worn)

  return heroSceneOf({
    pose: poseFor(pet, props),
    items: look.items,
    creature,
    logo: look.logo,
    wear: look.wear,
    neck: look.neck
  })
}

const neckCellsOf = (scene) => layerOf(scene, 'neck')

describe('the scarf on the hand-drawn pets', () => {
  NECK_STATES.forEach((state) => {
    it(`shows round the neck, clear of the face and the coin: ${ state.name }`, () => {
      BODIES.forEach((body) => {
        const bare = heroOf(body, state)
        const face = spotsOf(bare.upper[0].cells.filter(isFaceTone))
        const coin = spotsOf(bare.coin?.cells ?? [])
        const scene = heroNeckOf(body, state, 'scarf')
        const cells = neckCellsOf(scene)
        const name = `${ body.name } ${ state.name }`

        expect(cells.length, name).toBeGreaterThan(10)
        expect(cells.filter((cell) => face.has(keyOf(cell))), name).toEqual([])
        expect(cells.filter((cell) => coin.has(keyOf(cell))), name).toEqual([])
        expect(cells.every(isInside(32)), name).toBe(true)
        expect(scene.headThing, name).toBe(bare.headThing)
      })
    })
  })

  it('goes with any look on the head, which still draws as it does alone', () => {
    const [dogBody] = BODIES

    HEAD_WEARS.forEach((wear) => {
      const alone = heroOf(dogBody, STATES[0], wear)
      const both = heroNeckOf(dogBody, STATES[0], [wear, 'scarf'])

      expect(wearCellsOf(both), wear).toEqual(wearCellsOf(alone))
      expect(neckCellsOf(both).length, wear).toBeGreaterThan(10)
    })
  })

  it('shows nothing on eggs and ghosts', () => {
    const hidden = STATES.filter(({ name }) => ['egg', 'ghost'].includes(name))

    hidden.forEach((state) => BODIES.slice(0, 2).forEach((body) => {
      expect(neckCellsOf(heroNeckOf(body, state, 'scarf'))).toEqual([])
    }))
  })
})

const classicNeckOf = (species, { options, props }, worn) => {
  const pet = { ...samplePet({ seed: 11, ...options }), kind: { species, items: ['hat'] } }
  const look = wornLook(pixelLookOf(pet), worn)

  return sceneOf({ pose: poseFor(pet, props), look })
}

describe('the scarf on the classic animals', () => {
  it('shows on every animal in every pose, clear of the eyes, inside the picture', () => {
    CLASSICS.forEach((species) => CLASSIC_STATES.forEach((state) => {
      const scene = classicNeckOf(species, state, 'scarf')
      const cells = neckCellsOf(scene)
      const eyes = spotsOf(layerOf(scene, 'eyes'))
      const name = `${ species } ${ state.name }`

      if (state.name === 'ghost') {
        expect(cells, name).toEqual([])

        return
      }

      expect(cells.length, name).toBeGreaterThan(10)
      expect(cells.filter((cell) => eyes.has(keyOf(cell))), name).toEqual([])
      expect(cells.every(isInside(CLASSIC.SCENE)), name).toBe(true)
    }))
  })

  it('keeps the kind\'s own hat on with the scarf, and a look on the head too', () => {
    CLASSICS.forEach((species) => {
      const hatOnly = layerOf(classicNeckOf(species, STATES[0], null), 'items')
      const withScarf = classicNeckOf(species, STATES[0], 'scarf')
      const both = classicNeckOf(species, STATES[0], ['crown', 'scarf'])
      const crown = classicNeckOf(species, STATES[0], 'crown')

      expect(layerOf(withScarf, 'items'), species).toEqual(hatOnly)
      expect(layerOf(both, 'items'), species).toEqual(layerOf(crown, 'items'))
      expect(neckCellsOf(both).length, species).toBeGreaterThan(10)
    })
  })
})
