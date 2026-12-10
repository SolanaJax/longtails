import { HABITAT_THINGS, THING_TONES } from '@/app/components/pet/habitatThings'
import { FIXED } from '@/app/components/pet/hero/ramp'
import { cellsOf } from '@/app/components/pet/hero/sprite'
import { artOf, pathsOf } from '@/app/components/pet/pixel/grid'
import { stampRowsOf } from '@/app/components/pet/stampIcons'
import { badgeRowsOf } from '@/app/lib/share/badgeIcons'

// The small pixel picture a card may carry next to its words: a ladder month's stamp, a habitat
// thing it won, or a badge (share/badgeIcons.js, `earned` false for its greys). As paths on its
// own grid, so the page and the image draw the same one.

const fixedColourOf = (tone) => FIXED[tone] ?? null

const sameColour = (hex) => hex

const BADGE_ROWS = [
  {
    isMatch: (badge) => Boolean(badge?.badge),
    rowsOf: (badge) => badgeRowsOf(badge.badge, badge.earned ?? true),
    pathsOf: (rows) => pathsOf(cellsOf(rows), fixedColourOf)
  },
  {
    isMatch: (badge) => Boolean(badge?.stamp),
    rowsOf: (badge) => stampRowsOf(badge.stamp),
    pathsOf: (rows) => pathsOf(cellsOf(rows), fixedColourOf)
  },
  {
    isMatch: (badge) => Boolean(HABITAT_THINGS[badge?.thing]),
    rowsOf: (badge) => HABITAT_THINGS[badge.thing].rows,
    pathsOf: (rows) => pathsOf(artOf(rows, THING_TONES), sameColour)
  }
]

/**
 * A badge's art: { width, height, paths: [{ fill, d }] } in grid pixels, or null for none.
 * @param {{ stamp?: string, thing?: string, badge?: string, earned?: boolean }|null} badge
 */
export const badgeArtOf = (badge) => {
  const row = BADGE_ROWS.find((each) => each.isMatch(badge))
  const rows = row?.rowsOf(badge)
  if (!rows) return null

  return { width: rows[0].length, height: rows.length, paths: row.pathsOf(rows) }
}
