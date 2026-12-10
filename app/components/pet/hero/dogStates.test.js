import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { heroSceneOf } from '@/app/components/pet/hero/scene'
import { poseOf } from '@/app/components/pet/lib/pose'
import { pixelLookOf } from '@/app/components/pet/pixel/look'
import { HERO_STATES } from '@/app/lab/hero/states'

// Every dog state in the lab, as a short fingerprint of its scene, taken before the scene code
// learned to draw other creatures. Any change to how the dog looks changes a fingerprint.

const fingerprintOf = ({ pet, props = {} }) => {
  const { meal, ...rest } = props
  const pose = poseOf({ state: pet, meal: meal ? { size: meal, key: 1 } : null, ...rest })
  const scene = heroSceneOf({ pose, items: pixelLookOf(pet).items })

  // The dog has no coin. The key is newer than the fingerprints, so it is left out of them.
  const drawn = { ...scene, coin: undefined }

  return createHash('sha1').update(JSON.stringify(drawn)).digest('hex').slice(0, 12)
}

const FINGERPRINTS = {
  adult: 'b0bebef0f1db',
  asleep: 'f952b7bae715',
  baby: '72f550ad3b7f',
  calm: '8edb981a976a',
  crowd: 'b4aa812a6b0a',
  crown: '6291973a1feb',
  devastated: 'f97aed626b52',
  'eat $1': '887ae30b7617',
  'eat $20': 'd568b365dbf5',
  'eat $5': '0ab7c042d4b0',
  ecstatic: '50a8a1947148',
  egg: 'a141ef61bb2a',
  elder: 'd01be29f304c',
  everything: '93fc503fc491',
  full: '9d7e87f995a8',
  ghost: 'febb6990366e',
  gift: 'db76f5d90a2c',
  glasses: '9570404b9065',
  happy: 'b0bebef0f1db',
  hat: 'dbc801efdb95',
  hungry: '52b0004701fb',
  kid: '216783251cbc',
  leash: '1f91ac1af176',
  nervous: '393665f445de',
  news: '21997e9a0ddb',
  packing: '4ef21169ec8c',
  petted: '3674f879a0b4',
  sad: '7614e8e8a237',
  sick: '6fa6ae72714b',
  stuck: '8479ed267774',
  sulking: '53f7f5721b58',
  thin: 'f6c2bceb48e1',
  unwell: 'b89d4e5b5b31',
  worried: '7db475b01001'
}

describe('the hero dog states', () => {
  it('look exactly as approved', () => {
    const fingerprints = Object.fromEntries(HERO_STATES.map((state) => {
      return [state.name, fingerprintOf(state)]
    }))

    expect(fingerprints).toEqual(FINGERPRINTS)
  })
})
