import { describe, expect, it } from 'vitest'
import { ranchOf, tripOf } from '@/app/components/habitat/ranch'

const farmOf = (width) => {
  const residents = Array.from({ length: 15 }, (_, i) => ({ speaks: i % 4 === 1 }))
  const plan = ranchOf({ width, residents, toys: [] })

  return { ...plan, width, stops: [...plan.stops, ...plan.lanes] }
}

describe('room for the farm sprites', () => {
  it.each([
    [320, 21], [360, 21], [375, 30], [390, 34], [600, 54], [768, 54], [922, 78], [1260, 78]
  ])('keeps homes and walk stops clear of the banks at %i px', (width, bank) => {
    const { homes, stops } = farmOf(width)
    const radius = Math.max(...homes.map((home) => home.size)) / 2

    for (const spot of [...homes, ...stops]) {
      expect(Math.min(spot.x, width - spot.x)).toBeGreaterThanOrEqual(bank + radius)
    }
  })

  it('leaves daylight between full-size sleepers and wide neighbours', () => {
    for (const width of [600, 768, 820, 922, 980, 1100]) {
      const { homes } = farmOf(width)
      const row = homes.filter((home) => home.row === homes.at(-1).row)

      for (const [i, pet] of row.entries()) {
        if (i) expect(pet.x - row[i - 1].x).toBeGreaterThanOrEqual(pet.size + 12)
      }
    }
  })

  it.each([678, 768, 871, 872, 917])('keeps a route open for 16 pets at %i px', (width) => {
    const residents = Array(16).fill({ speaks: true, footprint: { height: 40 } })
    const plan = ranchOf({ width, residents, toys: [] })
    const homes = plan.homes.map((home) => ({ ...home, speaks: true }))
    const field = { ...plan, homes, width, stops: [...plan.stops, ...plan.lanes] }

    expect(homes.some((home) => tripOf(home, field, [], 0))).toBe(true)
  })

  it('keeps a short trip on the first row above the phone dock', () => {
    for (const width of [320, 360, 375, 390]) {
      const field = farmOf(width)
      field.stops = field.stops.filter((spot) => spot.y <= (width === 320 ? 110 : 200))
      const walker = field.homes[width === 320 ? 0 : 1]

      expect(tripOf(walker, field, [], 0)).not.toBeNull()
    }
  })
})
