import { seedOf } from '@/app/lib/pet/engine/seed'

// Seeded randomness. The same seed always gives the same pet, on the server and in the browser.

// The same FNV-1a hash the engine uses for a pet's seed.
export const hashString = (text) => seedOf(String(text))

const mulberry = (seed) => {
  let state = seed >>> 0

  return () => {
    state = (state + 0x6d2b79f5) >>> 0

    let mixed = state
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

// One stream per trait, so adding a trait later never reshuffles the existing ones.
export const traitRandom = (seed, trait) => mulberry(hashString(`${ seed }:${ trait }`))

export const pick = (random, list) => list[Math.floor(random() * list.length)]

export const between = (random, min, max) => min + random() * (max - min)
