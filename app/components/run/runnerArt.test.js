import { expect, it } from 'vitest'
import { BOARDS } from '@/app/components/pet/sprite/motion'
import { HEAD_WEARS } from '@/app/components/pet/wear'
import { runnerRows } from '@/app/components/run/runnerArt'

const runners = BOARDS.filter(({ art }) => art.walk)

it.each(runners)('keeps the $name runner on the chart grid', ({ name }) => {
  const kind = name.toLowerCase()
  const run = Array.from({ length: 8 }, (_, tick) => runnerRows(kind, 'run', tick))
  const jump = ['takeoff', 'air', 'land'].map((pose) => runnerRows(kind, pose, 0))
  const looks = HEAD_WEARS.map((hat) => runnerRows(kind, 'run', 3, [hat], 'kid'))

  expect(new Set(jump.map((rows) => rows.join(''))).size).toBe(3)
  for (const rows of [...run, ...jump, ...looks]) {
    expect(rows).toHaveLength(24)
    expect(rows.every((row) => row.length === 24)).toBe(true)
    expect(rows.slice(22)).toEqual(['.'.repeat(24), '.'.repeat(24)])
    expect(rows[12].slice(5, 19)).toMatch(/[^.]/)
  }
})
