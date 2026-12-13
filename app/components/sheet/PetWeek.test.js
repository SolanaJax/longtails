import { describe, expect, it } from 'vitest'
import { weekOf } from '@/app/components/sheet/PetWeek'

const day = (i, close) => ({ t: i * 86400000, close })

describe('the week in the pet sheet', () => {
  it('takes the last seven calendar days and keeps the last price each day', () => {
    const prices = [day(2, 4), day(7.5, 6), day(3, 5), day(7, 3), day(9, 0)]
    const points = weekOf(prices)
    expect(points.map((point) => point.close)).toEqual([5, 6, 0])
    expect(points.map((point) => point.i)).toEqual([0, 4, 6])
    expect(points[1].y).toBeLessThan(points[2].y)
  })

  it('shows a flat series at a single height', () => {
    expect(weekOf([day(0, 7), day(1, 7)]).map((point) => point.y)).toEqual([26, 26])
  })

  it('does not make a chart from missing prices or a single day', () => {
    expect(weekOf(null)).toBeNull()
    expect(weekOf([day(1, 3), day(2, null), day(3, -9), day(30, 2)])).toBeNull()
    expect(weekOf([day(1, 3), day(1.5, 7)])).toBeNull()
  })
})
