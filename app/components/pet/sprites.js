import { FIXED } from '@/app/components/pet/hero/ramp'
import { cellsOf } from '@/app/components/pet/hero/sprite'
import { CRUMB, THORN, TREAT } from '@/app/components/pet/hero/things'

// Small sprites to draw at any scale, as rows of the pets' legend (hero/sprite.js): the treat,
// and for the walk the crumb (the common pickup) and the thorn (jump over it).
export { CRUMB, THORN, TREAT }

const colourOf = (tone) => FIXED[tone] ?? null

/**
 * A sprite's pixels in their fixed colours, for a canvas or any other renderer.
 * @param {string[]} rows CRUMB, THORN, TREAT or any rows of the pets' legend
 * @returns {Array<[number, number, string]>} x, y and the colour, top left first
 */
export const pixelsOf = (rows) => cellsOf(rows)
  .map(([x, y, tone]) => [x, y, colourOf(tone)])
  .filter(([, , fill]) => fill)
